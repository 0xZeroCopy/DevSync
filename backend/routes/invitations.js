const express = require("express");
const mongoose = require("mongoose");
const Invitation = require("../models/Invitation");
const Project = require("../models/Project");
const User = require("../models/User");
const { authenticate } = require("../middleware/auth");
const { normalizeProjectRole, VALID_COLLABORATOR_ROLES } = require("../middleware/rbac");
const { serializeInvitation, serializeProject } = require("../utils/serialize");

const router = express.Router();

router.use(authenticate);

// GET /api/invitations - list invitations sent to or from current user
router.get("/", async (req, res, next) => {
  try {
    const user = req.user;
    const invitations = await Invitation.find({
      $or: [
        { toUserId: user._id },
        { toUsername: user.username },
        { toEmail: user.email },
        { fromUserId: user._id },
      ],
    }).sort({ createdAt: -1 });

    res.json({
      invitations: invitations.map(serializeInvitation),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/invitations/:id/respond - accept or decline an invite / join_request
router.post("/:id/respond", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, role } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "INVALID_INVITATION_ID", message: "Invalid invitation ID." });
    }
    if (action !== "accept" && action !== "decline") {
      return res.status(400).json({ error: "INVALID_ACTION", message: "Action must be accept or decline." });
    }

    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Invitation not found." });
    }
    if (invitation.status !== "pending") {
      return res.status(409).json({
        error: "ALREADY_RESOLVED",
        message: `Invitation has already been ${invitation.status}.`,
      });
    }

    const project = await Project.findById(invitation.projectId);
    if (!project) {
      return res.status(404).json({ error: "PROJECT_NOT_FOUND", message: "Project no longer exists." });
    }

    const user = req.user;
    const isJoinRequest = invitation.type === "join_request";

    if (isJoinRequest) {
      // Only the Project Owner can approve or decline a join request
      if (project.ownerId.toString() !== user._id.toString()) {
        return res.status(403).json({
          error: "INSUFFICIENT_ROLE",
          message: "Only the project Owner can approve or decline join requests.",
        });
      }
    } else {
      // Only the invited recipient can accept or decline an invite
      const matchesRecipient =
        (invitation.toUserId && invitation.toUserId.toString() === user._id.toString()) ||
        (invitation.toUsername && invitation.toUsername === user.username) ||
        (invitation.toEmail && invitation.toEmail === user.email);

      if (!matchesRecipient) {
        return res.status(403).json({
          error: "FORBIDDEN",
          message: "You are not the recipient of this invitation.",
        });
      }
    }

    if (action === "decline") {
      invitation.status = "declined";
      await invitation.save();
      return res.json({ invitation: serializeInvitation(invitation) });
    }

    // Accept: add member with normalized RBAC role (Editor | Viewer)
    let memberUser = user;
    if (isJoinRequest) {
      memberUser = await User.findById(invitation.fromUserId);
      if (!memberUser) {
        return res.status(404).json({ error: "USER_NOT_FOUND", message: "Requesting user not found." });
      }
    }

    const requestedOrDefaultRole = normalizeProjectRole(role || invitation.role, "Editor");
    const grantedRole = VALID_COLLABORATOR_ROLES.includes(requestedOrDefaultRole)
      ? requestedOrDefaultRole
      : "Editor";

    const alreadyMember = project.collaborators.some(
      (c) => c.userId.toString() === memberUser._id.toString()
    );
    if (!alreadyMember && project.ownerId.toString() !== memberUser._id.toString()) {
      project.collaborators.push({
        userId: memberUser._id,
        name: memberUser.name,
        username: memberUser.username,
        email: memberUser.email,
        role: grantedRole,
        avatarColor: memberUser.avatarColor || "#8B5CF6",
      });
      await project.save();
    }

    invitation.status = "accepted";
    if (!isJoinRequest && !invitation.toUserId) {
      invitation.toUserId = user._id;
    }
    await invitation.save();

    res.json({
      invitation: serializeInvitation(invitation),
      project: serializeProject(project, req.user),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
