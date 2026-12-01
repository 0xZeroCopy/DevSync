const express = require("express");
const IntentLog = require("../models/IntentLog");
const ExecutionHistory = require("../models/ExecutionHistory");
const File = require("../models/File");
const { authenticate } = require("../middleware/auth");
const { requireProjectRole } = require("../middleware/rbac");

const router = express.Router({ mergeParams: true });

router.use(authenticate);

function serializeIntentLog(doc) {
  const d = doc.toObject ? doc.toObject() : doc;
  return {
    id: d._id.toString(),
    projectId: d.projectId ? d.projectId.toString() : null,
    lockId: d.lockId || "",
    eventType: d.eventType,
    userId: d.userId,
    userName: d.userName || "",
    filePath: d.filePath || "",
    symbolPath: d.symbolPath,
    intent: d.intent || "",
    note: d.note || "",
    reason: d.reason || "",
    startOffset: d.startOffset || 0,
    endOffset: d.endOffset || 0,
    expiresAt: d.expiresAt,
    createdAt: d.createdAt,
  };
}

function serializeExecution(doc) {
  const d = doc.toObject ? doc.toObject() : doc;
  return {
    id: d._id.toString(),
    projectId: d.projectId ? d.projectId.toString() : "",
    fileId: d.fileId ? d.fileId.toString() : null,
    filePath: d.filePath,
    language: d.language,
    command: d.command,
    userId: d.userId ? d.userId.toString() : "",
    userName: d.userName,
    username: d.username,
    stdout: d.stdout || [],
    stderr: d.stderr || [],
    testResults: d.testResults || [],
    exitCode: d.exitCode ?? 0,
    durationMs: d.durationMs ?? 0,
    createdAt: d.createdAt,
  };
}

// GET /api/projects/:projectId/intent-logs - Owner, Editor, Viewer
router.get(
  "/intent-logs",
  requireProjectRole("Owner", "Editor", "Viewer"),
  async (req, res, next) => {
    try {
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
      const logs = await IntentLog.find({ projectId: req.project._id })
        .sort({ createdAt: -1 })
        .limit(limit);
      res.json({ logs: logs.map(serializeIntentLog) });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/projects/:projectId/intent-logs - Owner or Editor
router.post(
  "/intent-logs",
  requireProjectRole("Owner", "Editor"),
  async (req, res, next) => {
    try {
      const {
        lockId = "",
        eventType = "LOCK_ACQUIRED",
        filePath = "",
        symbolPath,
        intent = "",
        note = "",
        reason = "",
        startOffset = 0,
        endOffset = 0,
        expiresAt = null,
      } = req.body || {};

      if (!symbolPath) {
        return res.status(400).json({ error: "MISSING_SYMBOL_PATH", message: "symbolPath is required." });
      }

      const log = await IntentLog.create({
        projectId: req.project._id,
        lockId,
        eventType,
        userId: req.user._id.toString(),
        userName: req.user.name,
        filePath,
        symbolPath,
        intent,
        note,
        reason,
        startOffset,
        endOffset,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      });

      res.status(201).json({ log: serializeIntentLog(log) });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/projects/:projectId/executions - Owner, Editor, Viewer
router.get(
  "/executions",
  requireProjectRole("Owner", "Editor", "Viewer"),
  async (req, res, next) => {
    try {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
      const executions = await ExecutionHistory.find({ projectId: req.project._id })
        .sort({ createdAt: -1 })
        .limit(limit);
      res.json({ executions: executions.map(serializeExecution) });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/projects/:projectId/executions - Owner or Editor
router.post(
  "/executions",
  requireProjectRole("Owner", "Editor"),
  async (req, res, next) => {
    try {
      const {
        filePath,
        language = "javascript",
        command = "",
        stdout = [],
        stderr = [],
        testResults = [],
        exitCode = 0,
        durationMs = 0,
      } = req.body || {};

      if (!filePath) {
        return res.status(400).json({ error: "MISSING_FILE_PATH", message: "filePath is required." });
      }

      const fileDoc = await File.findOne({ projectId: req.project._id, filePath });
      const created = await ExecutionHistory.create({
        projectId: req.project._id,
        fileId: fileDoc ? fileDoc._id : null,
        filePath,
        language,
        command,
        userId: req.user._id,
        userName: req.user.name,
        username: req.user.username,
        stdout: Array.isArray(stdout) ? stdout : [],
        stderr: Array.isArray(stderr) ? stderr : [],
        testResults: Array.isArray(testResults) ? testResults : [],
        exitCode: Number(exitCode) || 0,
        durationMs: Number(durationMs) || 0,
      });

      res.status(201).json({ execution: serializeExecution(created) });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
module.exports.serializeIntentLog = serializeIntentLog;
module.exports.serializeExecution = serializeExecution;
