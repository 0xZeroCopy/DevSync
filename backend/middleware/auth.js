const crypto = require("crypto");
const Session = require("../models/Session");
const User = require("../models/User");

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function generateSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const headerToken = req.headers["x-session-token"];
  if (typeof headerToken === "string" && headerToken.trim()) {
    return headerToken.trim();
  }
  return null;
}

async function createSession(userId, userAgent = "") {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await Session.create({
    tokenHash,
    userId,
    userAgent: String(userAgent || "").slice(0, 250),
    expiresAt,
  });

  return { token, expiresAt };
}

async function resolveSessionUser(token) {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = await Session.findOne({ tokenHash });
  if (!session) return null;
  if (session.expiresAt <= new Date()) {
    await Session.deleteOne({ _id: session._id });
    return null;
  }
  const user = await User.findById(session.userId);
  if (!user) return null;
  return { user, session, tokenHash };
}

async function authenticate(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        error: "UNAUTHORIZED",
        message: "Missing session token. Please sign in.",
      });
    }

    const resolved = await resolveSessionUser(token);
    if (!resolved) {
      return res.status(401).json({
        error: "INVALID_SESSION",
        message: "Session token is invalid or has expired.",
      });
    }

    req.user = resolved.user;
    req.session = resolved.session;
    req.sessionTokenHash = resolved.tokenHash;
    next();
  } catch (err) {
    next(err);
  }
}

async function optionalAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (token) {
      const resolved = await resolveSessionUser(token);
      if (resolved) {
        req.user = resolved.user;
        req.session = resolved.session;
        req.sessionTokenHash = resolved.tokenHash;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  SESSION_TTL_MS,
  generateSessionToken,
  hashToken,
  extractBearerToken,
  createSession,
  resolveSessionUser,
  authenticate,
  optionalAuth,
};
