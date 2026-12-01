require("dotenv").config();
const http = require("http");
const mongoose = require("mongoose");
const { WebSocketServer } = require("ws");
const LockManager = require("./lockManager");
const { createApp } = require("./app");
const { connectDB, isDbConnected } = require("./db");
const { seedIfEmpty } = require("./utils/seed");
const Project = require("./models/Project");
const IntentLog = require("./models/IntentLog");
const { getUserProjectRole } = require("./middleware/rbac");

function sendJson(socket, payload) {
  if (socket && socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(payload));
  }
}

function persistIntentLog(entry) {
  if (!isDbConnected() || !entry?.symbolPath) return;
  const projectId =
    entry.projectId && mongoose.isValidObjectId(entry.projectId)
      ? entry.projectId
      : null;

  IntentLog.create({
    projectId,
    lockId: entry.lockId || "",
    eventType: entry.eventType,
    userId: String(entry.userId || "anonymous"),
    userName: entry.userName || "",
    filePath: entry.filePath || "",
    symbolPath: entry.symbolPath,
    intent: entry.intent || "",
    note: entry.note || "",
    reason: entry.reason || "",
    startOffset: entry.startOffset || 0,
    endOffset: entry.endOffset || 0,
    expiresAt: entry.expiresAt ? new Date(entry.expiresAt) : null,
  }).catch((err) => {
    console.warn("[IntentLog] Failed to persist:", err.message);
  });
}

async function checkWsWritePermission(projectId, userId) {
  if (!isDbConnected() || !projectId || !mongoose.isValidObjectId(projectId)) {
    return { allowed: true };
  }
  const project = await Project.findById(projectId);
  if (!project) return { allowed: true };
  const role = getUserProjectRole(project, { _id: userId, id: userId });
  if (role === "Owner" || role === "Editor") {
    return { allowed: true, role };
  }
  return {
    allowed: false,
    role: role || "None",
    reason: "INSUFFICIENT_ROLE",
  };
}

function startServer(
  port = Number(process.env.PORT) || 8080,
  leaseMs = 30000,
  handoverTimeoutMs = leaseMs
) {
  const app = createApp();
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer });
  const userSockets = new Map();
  const pendingHandovers = new Map();

  function broadcast(payload, socket = null) {
    for (const client of wss.clients) {
      if (client === socket) continue;
      sendJson(client, payload);
    }
  }

  const lockManager = new LockManager(
    leaseMs,
    (msg) => {
      if (msg.type === "HANDOVER_FAILED") {
        const awaiter = pendingHandovers.get(msg.requestId);
        if (awaiter) {
          clearTimeout(awaiter.timer);
          pendingHandovers.delete(msg.requestId);
          awaiter.resolve({
            type: "HANDOVER_DECLINED",
            requestId: msg.requestId,
            symbolPath: msg.symbolPath,
            fromUserId: msg.fromUserId,
            toUserId: msg.toUserId,
            reason: "REQUEST_EXPIRED",
          });
        }
        return;
      }
      broadcast(msg);
      if (msg.type === "LOCK_RELEASED") {
        persistIntentLog({
          eventType: msg.reason === "EXPIRED" ? "LOCK_EXPIRED" : "LOCK_RELEASED",
          userId: msg.ownerId,
          filePath: msg.filePath,
          symbolPath: msg.symbolPath,
          reason: msg.reason,
        });
      }
    },
    handoverTimeoutMs
  );

  const sweepTimer = setInterval(() => {
    lockManager.removeExpired();
  }, 1000);

  wss.on("close", () => {
    clearInterval(sweepTimer);
    for (const [, awaiter] of pendingHandovers) {
      clearTimeout(awaiter.timer);
      awaiter.resolve({ type: "HANDOVER_DECLINED", reason: "SERVER_SHUTDOWN" });
    }
    pendingHandovers.clear();
    if (httpServer.listening) {
      httpServer.close();
    }
  });

  wss.on("connection", (socket) => {
    sendJson(socket, lockManager.getState());

    socket.on("message", async (rawData) => {
      let msg;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        sendJson(socket, { type: "ERROR", reason: "INVALID_JSON" });
        return;
      }

      if (!msg || typeof msg.type !== "string") {
        sendJson(socket, { type: "ERROR", reason: "MISSING_MESSAGE_TYPE" });
        return;
      }

      const uid =
        msg.userId || msg.ownerId || msg.fromUserId || msg.responderUserId;
      if (uid) {
        userSockets.set(uid, socket);
        socket.userId = uid;
      }

      let response;
      switch (msg.type) {
        case "IDENTIFY":
          response = msg.userId
            ? { type: "IDENTIFIED", userId: msg.userId }
            : { type: "ERROR", reason: "MISSING_USER_ID" };
          break;

        case "ACQUIRE_LOCK": {
          if (msg.projectId && msg.ownerId) {
            const perm = await checkWsWritePermission(
              msg.projectId,
              msg.ownerId
            );
            if (!perm.allowed) {
              response = {
                type: "LOCK_DENIED",
                filePath: msg.filePath,
                symbolPath: msg.symbolPath,
                reason: "INSUFFICIENT_ROLE",
                message: `Viewers cannot acquire symbol locks (your role: ${perm.role}).`,
              };
              persistIntentLog({
                projectId: msg.projectId,
                eventType: "LOCK_DENIED",
                userId: msg.ownerId,
                userName: msg.ownerName,
                filePath: msg.filePath,
                symbolPath: msg.symbolPath,
                reason: "INSUFFICIENT_ROLE",
              });
              break;
            }
          }
          response = lockManager.acquireLock(msg);
          if (response.type === "LOCK_ACQUIRED") {
            broadcast(response, socket);
            persistIntentLog({
              projectId: msg.projectId,
              lockId: response.lockId,
              eventType: "LOCK_ACQUIRED",
              userId: response.ownerId,
              userName: response.ownerName,
              filePath: response.filePath,
              symbolPath: response.symbolPath,
              intent: response.intent,
              startOffset: response.startOffset,
              endOffset: response.endOffset,
              expiresAt: response.expiresAt,
            });
          } else if (response.type === "LOCK_DENIED") {
            persistIntentLog({
              projectId: msg.projectId,
              eventType: "LOCK_DENIED",
              userId: msg.ownerId,
              userName: msg.ownerName,
              filePath: msg.filePath,
              symbolPath: msg.symbolPath,
              reason: response.reason,
            });
          }
          break;
        }

        case "HEARTBEAT":
          response = lockManager.heartbeat(msg);
          break;

        case "RELEASE_LOCK":
          response = lockManager.releaseLock(msg);
          if (response.type === "LOCK_RELEASED") {
            broadcast(response, socket);
            persistIntentLog({
              projectId: msg.projectId,
              eventType: "LOCK_RELEASED",
              userId: response.ownerId,
              filePath: msg.filePath || "",
              symbolPath: response.symbolPath,
              reason: response.reason,
            });
          }
          break;

        case "GET_STATE":
          response = lockManager.getState();
          break;

        case "HANDOVER_REQUEST": {
          if (msg.projectId && msg.fromUserId) {
            const perm = await checkWsWritePermission(
              msg.projectId,
              msg.fromUserId
            );
            if (!perm.allowed) {
              response = {
                type: "HANDOVER_DECLINED",
                requestId: msg.requestId,
                symbolPath: msg.symbolPath,
                fromUserId: msg.fromUserId,
                toUserId: msg.toUserId,
                reason: "INSUFFICIENT_ROLE",
              };
              break;
            }
          }

          const req = lockManager.requestHandover(msg);
          if (req.type !== "HANDOVER_REQUEST") {
            response = req;
            break;
          }

          const targetSocket = userSockets.get(req.toUserId);
          if (!targetSocket || targetSocket.readyState !== targetSocket.OPEN) {
            lockManager.pendingHandovers.delete(req.requestId);
            response = {
              type: "HANDOVER_DECLINED",
              requestId: req.requestId,
              symbolPath: req.symbolPath,
              fromUserId: req.fromUserId,
              toUserId: req.toUserId,
              reason: "HOLDER_OFFLINE",
            };
            break;
          }

          sendJson(targetSocket, req);
          persistIntentLog({
            projectId: msg.projectId,
            eventType: "HANDOVER_REQUEST",
            userId: req.fromUserId,
            userName: req.fromUserName,
            filePath: req.filePath,
            symbolPath: req.symbolPath,
            note: req.note,
          });

          response = await new Promise((resolve) => {
            const timer = setTimeout(() => {
              pendingHandovers.delete(req.requestId);
              lockManager.pendingHandovers.delete(req.requestId);
              resolve({
                type: "HANDOVER_DECLINED",
                requestId: req.requestId,
                symbolPath: req.symbolPath,
                fromUserId: req.fromUserId,
                toUserId: req.toUserId,
                reason: "REQUEST_TIMEOUT",
              });
            }, lockManager.handoverTimeoutMs);

            pendingHandovers.set(req.requestId, {
              resolve,
              timer,
              projectId: msg.projectId || null,
            });
          });
          break;
        }

        case "HANDOVER_RESPONSE": {
          const pending = pendingHandovers.get(msg.requestId);
          if (pending) {
            clearTimeout(pending.timer);
            pendingHandovers.delete(msg.requestId);
          }

          response = lockManager.respondHandover({
            ...msg,
            responderUserId: msg.responderUserId || socket.userId,
          });

          if (response.type === "HANDOVER_ACCEPTED") {
            broadcast(response.lock);
            persistIntentLog({
              projectId: pending?.projectId || msg.projectId,
              lockId: response.lock?.lockId,
              eventType: "HANDOVER_ACCEPTED",
              userId: response.fromUserId,
              userName: response.fromUserName,
              filePath: response.lock?.filePath,
              symbolPath: response.symbolPath,
              intent: response.lock?.intent,
            });
          } else if (response.type === "HANDOVER_DECLINED") {
            persistIntentLog({
              projectId: pending?.projectId || msg.projectId,
              eventType: "HANDOVER_DECLINED",
              userId: response.toUserId || socket.userId,
              symbolPath: response.symbolPath,
              reason: response.reason,
            });
          }

          if (pending) {
            pending.resolve(response);
          }
          break;
        }

        default:
          response = {
            type: "ERROR",
            reason: "UNKNOWN_MESSAGE_TYPE",
          };
          break;
      }

      sendJson(socket, response);
    });

    socket.on("close", () => {
      if (socket.userId && userSockets.get(socket.userId) === socket) {
        userSockets.delete(socket.userId);
      }
    });
  });

  httpServer.listen(port, () => {
    const addr = httpServer.address();
    const actualPort = typeof addr === "object" && addr ? addr.port : port;
    console.log(
      `DevSync HTTP & WebSocket server listening on http://localhost:${actualPort} (ws://localhost:${actualPort})`
    );
  });

  return { app, httpServer, wss, lockManager, userSockets };
}

async function boot() {
  try {
    await connectDB();
    console.log(
      `[MongoDB] Connected to ${process.env.MONGO_URI || "mongodb://127.0.0.1:27017/devsync"}`
    );
    await seedIfEmpty();
  } catch (err) {
    console.error("[MongoDB] Connection warning:", err.message);
  }
  return startServer();
}

if (require.main === module) {
  boot();
}

module.exports = { startServer, boot };
