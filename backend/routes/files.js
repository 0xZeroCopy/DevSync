const express = require("express");
const mongoose = require("mongoose");
const File = require("../models/File");
const { authenticate } = require("../middleware/auth");
const { requireProjectRole } = require("../middleware/rbac");
const { extractSymbolsFromFile, inferLanguageFromPath } = require("../utils/starterFiles");
const { serializeFile } = require("../utils/serialize");

const router = express.Router({ mergeParams: true });

router.use(authenticate);

function buildDefaultFileContent(filePath, language) {
  if (language === "python") {
    return `def main():\n    print("Running ${filePath}")\n\nif __name__ == "__main__":\n    main()\n`;
  }
  if (language === "typescript" || language === "javascript") {
    return `export function main() {\n  console.log("Running ${filePath}");\n}\n`;
  }
  if (language === "markdown") {
    const fileName = filePath.split("/").pop();
    return `# ${fileName}\n\nProject documentation\n`;
  }
  if (language === "json") {
    return `{\n  "name": "${filePath}"\n}\n`;
  }
  return `// ${filePath}\n`;
}

// GET /api/projects/:projectId/files - Owner, Editor, Viewer
router.get("/", requireProjectRole("Owner", "Editor", "Viewer"), async (req, res, next) => {
  try {
    const files = await File.find({ projectId: req.project._id }).sort({ filePath: 1 });
    res.json({
      files: files.map(serializeFile),
      role: req.projectRole,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects/:projectId/files - Owner or Editor only
router.post("/", requireProjectRole("Owner", "Editor"), async (req, res, next) => {
  try {
    const cleanPath = String(req.body?.filePath || "")
      .trim()
      .replace(/^\/+/, "");
    if (!cleanPath) {
      return res.status(400).json({ error: "INVALID_FILE_PATH", message: "filePath is required." });
    }

    const language = req.body?.language || inferLanguageFromPath(cleanPath);
    const code =
      typeof req.body?.code === "string"
        ? req.body.code
        : buildDefaultFileContent(cleanPath, language);
    const symbols = Array.isArray(req.body?.symbols)
      ? req.body.symbols
      : extractSymbolsFromFile(cleanPath, code, language);

    const existing = await File.findOne({ projectId: req.project._id, filePath: cleanPath });
    if (existing) {
      return res.status(409).json({
        error: "FILE_EXISTS",
        message: `File "${cleanPath}" already exists in this project.`,
      });
    }

    const created = await File.create({
      projectId: req.project._id,
      filePath: cleanPath,
      language,
      runCommand: req.body?.runCommand || "",
      code,
      symbols,
      updatedBy: req.user._id,
    });

    req.project.updatedAt = new Date();
    await req.project.save();

    res.status(201).json({ file: serializeFile(created) });
  } catch (err) {
    next(err);
  }
});

// PUT /api/projects/:projectId/files - update code/symbols by filePath (Owner or Editor only)
router.put("/", requireProjectRole("Owner", "Editor"), async (req, res, next) => {
  try {
    const cleanPath = String(req.body?.filePath || "")
      .trim()
      .replace(/^\/+/, "");
    if (!cleanPath) {
      return res.status(400).json({ error: "INVALID_FILE_PATH", message: "filePath is required." });
    }

    let file = await File.findOne({ projectId: req.project._id, filePath: cleanPath });
    const language = req.body?.language || file?.language || inferLanguageFromPath(cleanPath);
    const code = typeof req.body?.code === "string" ? req.body.code : file?.code || "";
    const symbols = Array.isArray(req.body?.symbols)
      ? req.body.symbols
      : extractSymbolsFromFile(cleanPath, code, language);

    if (!file) {
      file = await File.create({
        projectId: req.project._id,
        filePath: cleanPath,
        language,
        runCommand: req.body?.runCommand || "",
        code,
        symbols,
        updatedBy: req.user._id,
      });
    } else {
      file.language = language;
      file.code = code;
      file.symbols = symbols;
      if (req.body?.runCommand !== undefined) file.runCommand = req.body.runCommand;
      file.updatedBy = req.user._id;
      await file.save();
    }

    res.json({ file: serializeFile(file) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/projects/:projectId/files/:fileId - update file by ID (Owner or Editor only)
router.patch("/:fileId", requireProjectRole("Owner", "Editor"), async (req, res, next) => {
  try {
    const { fileId } = req.params;
    if (!mongoose.isValidObjectId(fileId)) {
      return res.status(400).json({ error: "INVALID_FILE_ID", message: "Invalid file ID." });
    }

    const file = await File.findOne({ _id: fileId, projectId: req.project._id });
    if (!file) {
      return res.status(404).json({ error: "FILE_NOT_FOUND", message: "File not found." });
    }

    if (typeof req.body?.code === "string") {
      file.code = req.body.code;
    }
    if (req.body?.language) {
      file.language = req.body.language;
    }
    if (req.body?.filePath) {
      file.filePath = String(req.body.filePath).trim().replace(/^\/+/, "");
    }
    file.symbols = Array.isArray(req.body?.symbols)
      ? req.body.symbols
      : extractSymbolsFromFile(file.filePath, file.code, file.language);
    file.updatedBy = req.user._id;

    await file.save();
    res.json({ file: serializeFile(file) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/projects/:projectId/files - delete by ?filePath= or body.filePath (Owner or Editor only)
router.delete("/", requireProjectRole("Owner", "Editor"), async (req, res, next) => {
  try {
    const cleanPath = String(req.query?.filePath || req.body?.filePath || "")
      .trim()
      .replace(/^\/+/, "");
    if (!cleanPath) {
      return res.status(400).json({ error: "INVALID_FILE_PATH", message: "filePath is required." });
    }

    const deleted = await File.findOneAndDelete({
      projectId: req.project._id,
      filePath: cleanPath,
    });
    if (!deleted) {
      return res.status(404).json({ error: "FILE_NOT_FOUND", message: "File not found." });
    }
    res.json({ deleted: true, filePath: cleanPath });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/projects/:projectId/files/:fileId - delete by ID (Owner or Editor only)
router.delete("/:fileId", requireProjectRole("Owner", "Editor"), async (req, res, next) => {
  try {
    const { fileId } = req.params;
    if (!mongoose.isValidObjectId(fileId)) {
      return res.status(400).json({ error: "INVALID_FILE_ID", message: "Invalid file ID." });
    }
    const deleted = await File.findOneAndDelete({
      _id: fileId,
      projectId: req.project._id,
    });
    if (!deleted) {
      return res.status(404).json({ error: "FILE_NOT_FOUND", message: "File not found." });
    }
    res.json({ deleted: true, fileId });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
