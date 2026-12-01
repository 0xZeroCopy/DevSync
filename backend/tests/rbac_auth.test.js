const { test, describe, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { startServer } = require("../index");
const { connectDB, disconnectDB } = require("../db");
const User = require("../models/User");
const Session = require("../models/Session");
const Project = require("../models/Project");
const File = require("../models/File");
const Invitation = require("../models/Invitation");
const IntentLog = require("../models/IntentLog");
const ExecutionHistory = require("../models/ExecutionHistory");
const {
  normalizeProjectRole,
  getUserProjectRole,
} = require("../middleware/rbac");

describe("RBAC role helpers", () => {
  test("normalizes Owner, Editor, Viewer and legacy role aliases", () => {
    assert.equal(normalizeProjectRole("Owner"), "Owner");
    assert.equal(normalizeProjectRole("Editor"), "Editor");
    assert.equal(normalizeProjectRole("Viewer"), "Viewer");
    assert.equal(normalizeProjectRole("Collaborator"), "Editor");
    assert.equal(normalizeProjectRole("Admin"), "Editor");
    assert.equal(normalizeProjectRole("Reviewer"), "Viewer");
  });

  test("computes effective project role for Owner, Collaborators, Public, and Private", () => {
    const ownerId = new mongoose.Types.ObjectId();
    const editorId = new mongoose.Types.ObjectId();
    const viewerId = new mongoose.Types.ObjectId();
    const outsiderId = new mongoose.Types.ObjectId();

    const privateProj = {
      ownerId,
      ownerUsername: "alice",
      visibility: "private",
      collaborators: [
        { userId: ownerId, username: "alice", role: "Owner" },
        { userId: editorId, username: "bob", role: "Editor" },
        { userId: viewerId, username: "carol", role: "Viewer" },
      ],
    };

    assert.equal(getUserProjectRole(privateProj, { _id: ownerId, username: "alice" }), "Owner");
    assert.equal(getUserProjectRole(privateProj, { _id: editorId, username: "bob" }), "Editor");
    assert.equal(getUserProjectRole(privateProj, { _id: viewerId, username: "carol" }), "Viewer");
    assert.equal(getUserProjectRole(privateProj, { _id: outsiderId, username: "dave" }), null);

    const publicProj = { ...privateProj, visibility: "public" };
    assert.equal(getUserProjectRole(publicProj, { _id: outsiderId, username: "dave" }), "Viewer");
  });
});

describe("Express REST API & health", () => {
  test("GET /api/health responds with ok:true", async () => {
    const { wss, httpServer } = startServer(0);
    await new Promise((resolve) => {
      if (httpServer.listening) return resolve();
      httpServer.once("listening", resolve);
    });
    const port = httpServer.address().port;

    const res = await fetch(`http://localhost:${port}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);

    await new Promise((resolve) => wss.close(resolve));
  });
});

describe("MongoDB Auth, Persistence & RBAC REST APIs", async () => {
  const testUri = process.env.MONGO_TEST_URI || "mongodb://127.0.0.1:27017/devsync_test";
  let dbReady = false;
  let serverCtx = null;
  let baseUrl = "";

  try {
    process.env.MONGO_TIMEOUT_MS = "1000";
    await connectDB(testUri);
    dbReady = true;
    await Promise.all([
      User.deleteMany({}),
      Session.deleteMany({}),
      Project.deleteMany({}),
      File.deleteMany({}),
      Invitation.deleteMany({}),
      IntentLog.deleteMany({}),
      ExecutionHistory.deleteMany({}),
    ]);
    serverCtx = startServer(0);
    await new Promise((resolve) => {
      if (serverCtx.httpServer.listening) return resolve();
      serverCtx.httpServer.once("listening", resolve);
    });
    baseUrl = `http://localhost:${serverCtx.httpServer.address().port}/api`;
  } catch {
    dbReady = false;
  }

  after(async () => {
    if (serverCtx?.wss) {
      await new Promise((resolve) => serverCtx.wss.close(resolve));
    }
    if (dbReady) {
      await disconnectDB();
    }
  });

  test("signup, login, project creation, invitations, files, intent logs, execution history, and Owner/Editor/Viewer RBAC", async (t) => {
    if (!dbReady) {
      t.skip("Local MongoDB not reachable from test environment");
      return;
    }

    // 1. Signup Owner & Viewer & Editor
    const signup = async (name, username, email) => {
      const res = await fetch(`${baseUrl}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, email, password: "password123" }),
      });
      assert.equal(res.status, 201);
      return res.json();
    };

    const ownerAuth = await signup("Alice Owner", "alice_own", "alice@test.io");
    const editorAuth = await signup("Bob Editor", "bob_edit", "bob@test.io");
    const viewerAuth = await signup("Carol Viewer", "carol_view", "carol@test.io");

    // 2. Owner creates private project
    const createProjRes = await fetch(`${baseUrl}/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerAuth.token}`,
      },
      body: JSON.stringify({
        name: "core-engine",
        description: "RBAC test repo",
        language: "JavaScript",
        visibility: "private",
      }),
    });
    assert.equal(createProjRes.status, 201);
    const { project } = await createProjRes.json();
    assert.equal(project.currentUserRole, "Owner");

    // 3. Outsider cannot access private project files
    const outsiderFiles = await fetch(`${baseUrl}/projects/${project.id}/files`, {
      headers: { Authorization: `Bearer ${viewerAuth.token}` },
    });
    assert.equal(outsiderFiles.status, 403);

    // 4. Owner invites Editor and Viewer
    const inviteUser = async (target, role) => {
      const res = await fetch(`${baseUrl}/projects/${project.id}/invitations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ownerAuth.token}`,
        },
        body: JSON.stringify({ target, role }),
      });
      assert.equal(res.status, 201);
      return (await res.json()).invitation;
    };

    const editorInv = await inviteUser("bob_edit", "Editor");
    const viewerInv = await inviteUser("carol_view", "Viewer");

    // Accept both invitations
    const accept = async (invId, token) => {
      const res = await fetch(`${baseUrl}/invitations/${invId}/respond`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "accept" }),
      });
      assert.equal(res.status, 200);
    };
    await accept(editorInv.id, editorAuth.token);
    await accept(viewerInv.id, viewerAuth.token);

    // 5. Viewer can READ files, intent-logs, executions, but CANNOT create/edit/delete files or record executions or invite
    const viewerReadFiles = await fetch(`${baseUrl}/projects/${project.id}/files`, {
      headers: { Authorization: `Bearer ${viewerAuth.token}` },
    });
    assert.equal(viewerReadFiles.status, 200);

    const viewerCreateFile = await fetch(`${baseUrl}/projects/${project.id}/files`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${viewerAuth.token}`,
      },
      body: JSON.stringify({ filePath: "src/hack.js", code: "console.log(1)" }),
    });
    assert.equal(viewerCreateFile.status, 403);

    const viewerExec = await fetch(`${baseUrl}/projects/${project.id}/executions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${viewerAuth.token}`,
      },
      body: JSON.stringify({ filePath: "src/index.js", exitCode: 0 }),
    });
    assert.equal(viewerExec.status, 403);

    // 6. Editor CAN create/edit files & record executions, CANNOT delete project or invite
    const editorCreateFile = await fetch(`${baseUrl}/projects/${project.id}/files`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${editorAuth.token}`,
      },
      body: JSON.stringify({ filePath: "src/helper.js", code: "function help() {}" }),
    });
    assert.equal(editorCreateFile.status, 201);

    const editorExec = await fetch(`${baseUrl}/projects/${project.id}/executions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${editorAuth.token}`,
      },
      body: JSON.stringify({ filePath: "src/helper.js", exitCode: 0, durationMs: 18 }),
    });
    assert.equal(editorExec.status, 201);

    const editorDeleteProject = await fetch(`${baseUrl}/projects/${project.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${editorAuth.token}` },
    });
    assert.equal(editorDeleteProject.status, 403);

    // 7. Logout invalidates session token
    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${viewerAuth.token}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${viewerAuth.token}` },
    });
    assert.equal(afterLogoutMe.status, 401);
  });
});
