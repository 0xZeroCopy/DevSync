const { getUserProjectRole, normalizeProjectRole } = require("../middleware/rbac");

function serializeProject(projectDoc, currentUser = null) {
  const p = projectDoc.toObject ? projectDoc.toObject() : projectDoc;
  const collaborators = (p.collaborators || []).map((c) => {
    const uid = c.userId ? c.userId.toString() : "";
    return {
      id: uid,
      userId: uid,
      name: c.name,
      username: c.username,
      email: c.email || "",
      role: normalizeProjectRole(c.role, "Editor"),
      avatarColor: c.avatarColor || "#8B5CF6",
      joinedAt: c.joinedAt,
    };
  });

  return {
    id: p._id.toString(),
    name: p.name,
    slug: p.slug,
    description: p.description,
    language: p.language,
    visibility: p.visibility,
    defaultBranch: p.defaultBranch || "main",
    ownerId: p.ownerId ? p.ownerId.toString() : "",
    ownerName: p.ownerName,
    ownerUsername: p.ownerUsername,
    collaborators,
    currentUserRole: currentUser ? getUserProjectRole(p, currentUser) : null,
    stars: p.stars ?? 1,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function serializeFile(fileDoc) {
  const f = fileDoc.toObject ? fileDoc.toObject() : fileDoc;
  return {
    id: f._id.toString(),
    projectId: f.projectId ? f.projectId.toString() : "",
    filePath: f.filePath,
    language: f.language,
    runCommand: f.runCommand || "",
    code: f.code || "",
    symbols: f.symbols || [],
    updatedAt: f.updatedAt,
  };
}

function serializeInvitation(invDoc) {
  const inv = invDoc.toObject ? invDoc.toObject() : invDoc;
  return {
    id: inv._id.toString(),
    type: inv.type,
    projectId: inv.projectId ? inv.projectId.toString() : "",
    projectName: inv.projectName,
    projectDescription: inv.projectDescription || "",
    fromUserId: inv.fromUserId ? inv.fromUserId.toString() : "",
    fromUserName: inv.fromUserName,
    fromUsername: inv.fromUsername,
    fromUserAvatar: inv.fromUserAvatar || "#8B5CF6",
    toUserId: inv.toUserId ? inv.toUserId.toString() : null,
    toUsername: inv.toUsername || "",
    toEmail: inv.toEmail || "",
    role: normalizeProjectRole(inv.role, "Editor"),
    note: inv.note || "",
    status: inv.status,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  };
}

module.exports = {
  serializeProject,
  serializeFile,
  serializeInvitation,
};
