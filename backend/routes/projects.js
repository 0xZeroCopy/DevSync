const express = require("express");
const mongoose = require("mongoose");
const Project = require("../models/Project");
const File = require("../models/File");
const Invitation = require("../models/Invitation");
const IntentLog = require("../models/IntentLog");
const ExecutionHistory = require("../models/ExecutionHistory");
const User = require("../models/User");
const { authenticate } = require("../middleware/auth");
const {
  requireProjectRole,
  normalizeProjectRole,
  VALID_COLLABORATOR_ROLES,
} = require("../middleware/rbac");
const { getStarterFilesForProject } = require("../utils/starterFiles");
const { serializeProject, serializeInvitation } = require("../utils/serialize");

const router = express.Router();

router.use(authenticate);

// GET /api/projects - list all visible projects (owned, collaborator, or public)
router.get("/", async (req, res, next) => {
  try {
    const projects = await Project.find({
      $or: [
        { ownerId: req.user._id },
        { "collaborators.userId": req.user._id },
        { visibility: "public" },
      ],
    }).sort({ updatedAt: -1 });

    res.json({
      projects: projects.map((p) => serializeProject(p, req.user)),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/projects - create a new project (creator becomes Owner) + starter files
router.post("/", async (req, res, next) => {
  try {
    const {
      name,
      description = "No description provided.",
      language = "Python / Node.js",
      visibility = "private",
      defaultBranch = "main",
    } = req.body || {};

    const cleanName = String(name || "").trim();
    if (!cleanName) {
      return res.status(400).json({
        error: "INVALID_PROJECT_NAME",
        message: "Repository name is required.",
      });
    }

    const cleanVisibility = visibility === "public" ? "public" : "private";
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9-_]/g, "-");

    const project = await Project.create({
      name: cleanName,
      slug,
      description: String(description || "No description provided.").trim(),
      language: String(language || "Python / Node.js").trim(),
      visibility: cleanVisibility,
      defaultBranch: String(defaultBranch || "main").trim(),
      ownerId: req.user._id,
      ownerName: req.user.name,
      ownerUsername: req.user.username,
      collaborators: [
        {
          userId: req.user._id,
          name: req.user.name,
          username: req.user.username,
          email: req.user.email,
          role: "Owner",
          avatarColor: req.user.avatarColor || "#8B5CF6",
        },
      ],
    });

    const starterFiles = getStarterFilesForProject(project);
    await File.insertMany(
      starterFiles.map((f) => ({
        projectId: project._id,
        filePath: f.filePath,
        language: f.language,
        runCommand: f.runCommand || "",
        code: f.code,
        symbols: f.symbols || [],
        updatedBy: req.user._id,
      }))
    );

    res.status(201).json({
      project: serializeProject(project, req.user),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/projects/:projectId - Owner, Editor, or Viewer
router.get(
  "/:projectId",
  requireProjectRole("Owner", "Editor", "Viewer"),
  async (req, res) => {
    res.json({
      project: serializeProject(req.project, req.user),
      role: req.projectRole,
    });
  }
);

// PATCH /api/projects/:projectId - Owner only
router.patch("/:projectId", requireProjectRole("Owner"), async (req, res, next) => {
  try {
    const { name, description, visibility, language, defaultBranch } = req.body || {};
    const project = req.project;

    if (name !== undefined && String(name).trim()) {
      project.name = String(name).trim();
      project.slug = project.name.toLowerCase().replace(/[^a-z0-9-_]/g, "-");
    }
    if (description !== undefined) {
      project.description = String(description).trim();
    }
    if (visibility === "public" || visibility === "private") {
      project.visibility = visibility;
    }
    if (language !== undefined && String(language).trim()) {
      project.language = String(language).trim();
    }
    if (defaultBranch !== undefined && String(defaultBranch).trim()) {
      project.defaultBranch = String(defaultBranch).trim();
    }

    await project.save();
    res.json({ project: serializeProject(project, req.user) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/projects/:projectId - Owner only
router.delete("/:projectId", requireProjectRole("Owner"), async (req, res, next) => {
  try {
    const projectId = req.project._id;
    await Promise.all([
      Project.deleteOne({ _id: projectId }),
      File.deleteMany({ projectId }),
      Invitation.deleteMany({ projectId }),
      ExecutionHistory.deleteMany({ projectId }),
      IntentLog.deleteMany({ projectId }),
    ]);
    res.json({ deleted: true, projectId: projectId.toString() });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/projects/:projectId/members/:memberId - Owner only (change Editor/Viewer role or remove)
router.patch(
  "/:projectId/members/:memberId",
  requireProjectRole("Owner"),
  async (req, res, next) => {
    try {
      const { memberId } = req.params;
      const { role, action } = req.body || {};
      const project = req.project;

      if (!mongoose.isValidObjectId(memberId)) {
        return res.status(400).json({ error: "INVALID_MEMBER_ID", message: "Invalid member ID." });
      }
      if (project.ownerId.toString() === memberId) {
        return res.status(400).json({
          error: "CANNOT_MODIFY_OWNER",
          message: "Cannot demote or remove the project Owner.",
        });
      }

      const idx = project.collaborators.findIndex((c) => c.userId.toString() === memberId);
      if (idx === -1) {
        return res.status(404).json({ error: "MEMBER_NOT_FOUND", message: "Collaborator not found." });
      }

      if (action === "remove") {
        project.collaborators.splice(idx, 1);
      } else {
        const normalized = normalizeProjectRole(role, "");
        if (!VALID_COLLABORATOR_ROLES.includes(normalized)) {
          return res.status(400).json({
            error: "INVALID_ROLE",
            message: "Role must be Editor or Viewer.",
          });
        }
        project.collaborators[idx].role = normalized;
      }

      await project.save();
      res.json({ project: serializeProject(project, req.user) });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/projects/:projectId/invitations - Owner only
router.post(
  "/:projectId/invitations",
  requireProjectRole("Owner"),
  async (req, res, next) => {
    try {
      const { target, role = "Editor", note = "" } = req.body || {};
      const cleanTarget = String(target || "").trim().toLowerCase().replace(/^@/, "");
      if (!cleanTarget) {
        return res.status(400).json({
          error: "INVALID_TARGET",
          message: "Please specify a teammate username or email.",
        });
      }

      const assignedRole = normalizeProjectRole(role, "Editor");
      if (!VALID_COLLABORATOR_ROLES.includes(assignedRole)) {
        return res.status(400).json({
          error: "INVALID_ROLE",
          message: "Invitation role must be Editor or Viewer.",
        });
      }

      const targetUser = await User.findOne({
        $or: [{ username: cleanTarget }, { email: cleanTarget }],
      });

      if (targetUser && targetUser._id.toString() === req.user._id.toString()) {
        return res.status(400).json({
          error: "SELF_INVITE",
          message: "You are already the Owner of this repository.",
        });
      }

      if (
        targetUser &&
        req.project.collaborators.some(
          (c) => c.userId.toString() === targetUser._id.toString()
        )
      ) {
        return res.status(409).json({
          error: "ALREADY_MEMBER",
          message: `@${targetUser.username} is already a member of this repository.`,
        });
      }

      const invitation = await Invitation.create({
        type: "invite",
        projectId: req.project._id,
        projectName: req.project.name,
        projectDescription: req.project.description,
        fromUserId: req.user._id,
        fromUserName: req.user.name,
        fromUsername: req.user.username,
        fromUserAvatar: req.user.avatarColor || "#8B5CF6",
        toUserId: targetUser ? targetUser._id : null,
        toUsername: targetUser
          ? targetUser.username
          : cleanTarget.includes("@")
            ? ""
            : cleanTarget,
        toEmail: targetUser
          ? targetUser.email
          : cleanTarget.includes("@")
            ? cleanTarget
            : "",
        role: assignedRole,
        note: String(note || "").trim(),
        status: "pending",
      });

      res.status(201).json({ invitation: serializeInvitation(invitation) });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/projects/:projectId/join-requests - authenticated user requesting to join a public repo
router.post("/:projectId/join-requests", async (req, res, next) => {
  try {
    const { projectId } = req.params;
    if (!mongoose.isValidObjectId(projectId)) {
      return res.status(400).json({ error: "INVALID_PROJECT_ID", message: "Invalid project ID." });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ error: "PROJECT_NOT_FOUND", message: "Project not found." });
    }
    if (project.visibility !== "public") {
      return res.status(403).json({
        error: "PRIVATE_PROJECT",
        message: "Cannot request to join a private repository.",
      });
    }

    const isMember =
      project.ownerId.toString() === req.user._id.toString() ||
      project.collaborators.some((c) => c.userId.toString() === req.user._id.toString());
    if (isMember) {
      return res.status(409).json({
        error: "ALREADY_MEMBER",
        message: "You are already a member of this repository.",
      });
    }

    const existingPending = await Invitation.findOne({
      type: "join_request",
      projectId: project._id,
      fromUserId: req.user._id,
      status: "pending",
    });
    if (existingPending) {
      return res.json({ invitation: serializeInvitation(existingPending) });
    }

    const requestedRole = normalizeProjectRole(req.body?.role, "Editor");
    const safeRole = VALID_COLLABORATOR_ROLES.includes(requestedRole) ? requestedRole : "Editor";

    const joinReq = await Invitation.create({
      type: "join_request",
      projectId: project._id,
      projectName: project.name,
      projectDescription: project.description,
      fromUserId: req.user._id,
      fromUserName: req.user.name,
      fromUsername: req.user.username,
      fromUserAvatar: req.user.avatarColor || "#8B5CF6",
      toUserId: project.ownerId,
      toUsername: project.ownerUsername,
      role: safeRole,
      note: String(req.body?.note || "").trim(),
      status: "pending",
    });

    res.status(201).json({ invitation: serializeInvitation(joinReq) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
