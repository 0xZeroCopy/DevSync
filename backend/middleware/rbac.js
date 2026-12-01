const mongoose = require("mongoose");
const Project = require("../models/Project");

const VALID_COLLABORATOR_ROLES = ["Editor", "Viewer"];
const VALID_PROJECT_ROLES = ["Owner", "Editor", "Viewer"];

/**
 * Normalize legacy UI role labels into canonical RBAC roles: Owner | Editor | Viewer.
 */
function normalizeProjectRole(role, fallback = "Viewer") {
  if (!role || typeof role !== "string") return fallback;
  const r = role.trim().toLowerCase();
  if (r === "owner") return "Owner";
  if (r === "editor" || r === "collaborator" || r === "admin") return "Editor";
  if (r === "viewer" || r === "reviewer" || r === "read-only" || r === "readonly") {
    return "Viewer";
  }
  return fallback;
}

/**
 * Determine the effective RBAC role of a user on a project.
 * Returns "Owner" | "Editor" | "Viewer" | null (no access).
 */
function getUserProjectRole(project, user) {
  if (!project || !user) return null;
  const userIdStr = (user._id || user.id || "").toString();
  const usernameLower = (user.username || "").toLowerCase();

  if (
    (project.ownerId && project.ownerId.toString() === userIdStr) ||
    (project.ownerUsername && usernameLower && project.ownerUsername.toLowerCase() === usernameLower)
  ) {
    return "Owner";
  }

  const collab = (project.collaborators || []).find(
    (c) =>
      (c.userId && c.userId.toString() === userIdStr) ||
      (c.username && usernameLower && c.username.toLowerCase() === usernameLower)
  );

  if (collab) {
    return normalizeProjectRole(collab.role, "Editor");
  }

  if (project.visibility === "public") {
    return "Viewer";
  }

  return null;
}

/**
 * Express middleware enforcing project-level Owner / Editor / Viewer RBAC.
 */
function requireProjectRole(...allowedRoles) {
  return async (req, res, next) => {
    try {
      const projectId = req.params.projectId || req.params.id;
      if (!projectId || !mongoose.isValidObjectId(projectId)) {
        return res.status(400).json({
          error: "INVALID_PROJECT_ID",
          message: "Invalid project identifier.",
        });
      }

      const project = await Project.findById(projectId);
      if (!project) {
        return res.status(404).json({
          error: "PROJECT_NOT_FOUND",
          message: "Project not found.",
        });
      }

      const effectiveRole = getUserProjectRole(project, req.user);
      if (!effectiveRole) {
        return res.status(403).json({
          error: "FORBIDDEN",
          message: "You do not have permission to access this private repository.",
        });
      }

      if (allowedRoles.length > 0 && !allowedRoles.includes(effectiveRole)) {
        return res.status(403).json({
          error: "INSUFFICIENT_ROLE",
          requiredRoles: allowedRoles,
          currentRole: effectiveRole,
          message: `Action denied: requires ${allowedRoles.join(" or ")} role (your role is ${effectiveRole}).`,
        });
      }

      req.project = project;
      req.projectRole = effectiveRole;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = {
  VALID_COLLABORATOR_ROLES,
  VALID_PROJECT_ROLES,
  normalizeProjectRole,
  getUserProjectRole,
  requireProjectRole,
};
