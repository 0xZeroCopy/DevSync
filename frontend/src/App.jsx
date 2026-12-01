import React, { useState, useEffect, useRef, useCallback } from "react";

import Hero from "./pages/DevSyncHero.jsx";

import { Header } from "./components/Header";
import { SymbolTree } from "./components/SymbolTree";
import { CodeCanvas } from "./components/CodeCanvas";

import {
  HandoverModal,
  IncomingHandoverBanner,
} from "./components/HandoverModal";

import { BottomDrawer } from "./components/EventAuditDrawer";
import { CallGraphAlert } from "./components/CallGraphAlert";
import { AuthPage } from "./components/AuthPage";
import { ProfilePage } from "./components/ProfilePage";
import { Dashboard } from "./components/Dashboard";

import { useDevSyncSocket } from "./hooks/useDevSyncSocket";
import { extractSymbolsFromFile } from "./data/mockFiles";
import {
  WS_BASE_URL,
  authApi,
  projectsApi,
  invitationsApi,
  filesApi,
  telemetryApi,
  getSessionToken,
  setSessionToken,
} from "./lib/api";

import { AlertCircle, X, Layers } from "lucide-react";

function inferLanguage(filePath) {
  const ext = String(filePath || "").split(".").pop().toLowerCase();
  if (ext === "py") return "python";
  if (ext === "ts" || ext === "tsx") return "typescript";
  if (ext === "json") return "json";
  if (ext === "md") return "markdown";
  if (ext === "rs") return "rust";
  if (ext === "go") return "go";
  return "javascript";
}

export function App() {
  const [booting, setBooting] = useState(() => Boolean(getSessionToken()));
  const [currentUser, setCurrentUser] = useState(null);
  const [view, setView] = useState("landing");
  const [authMode, setAuthMode] = useState("signup");

  const [projects, setProjects] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [projectRole, setProjectRole] = useState("Viewer");

  const [currentFiles, setCurrentFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedSymbol, setSelectedSymbol] = useState(null);
  const [intentLogs, setIntentLogs] = useState([]);
  const [executions, setExecutions] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("ACQUIRE");
  const [targetLock, setTargetLock] = useState(null);

  const saveTimerRef = useRef(null);

  const loadDashboardData = useCallback(async () => {
    const [projData, invData] = await Promise.all([
      projectsApi.list(),
      invitationsApi.list(),
    ]);
    setProjects(projData.projects || []);
    setInvitations(invData.invitations || []);
    return projData.projects || [];
  }, []);

  // Hydrate authenticated session from MongoDB on mount
  useEffect(() => {
    const token = getSessionToken();
    if (!token) {
      setBooting(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const me = await authApi.getMe();
        if (cancelled) return;
        setCurrentUser(me.user);
        await loadDashboardData();
        if (!cancelled) setView("dashboard");
      } catch {
        setSessionToken(null);
        if (!cancelled) {
          setCurrentUser(null);
          setView("landing");
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadDashboardData]);

  // WebSocket Connection
  const {
    isConnected,
    locks,
    events,
    lastError,
    setLastError,
    handoverAlert,
    acquireLock,
    releaseLock,
    requestHandover,
    respondHandover,
    refreshState,
  } = useDevSyncSocket(WS_BASE_URL, currentUser, activeProject);

  // User Management
  const handleUpdateUser = async (updatedFields) => {
    const res = await authApi.updateMe(updatedFields);
    setCurrentUser(res.user);
    await loadDashboardData();
    return res.user;
  };

  const handleAuthSuccess = async (authenticatedUser, token) => {
    if (token) setSessionToken(token);
    setCurrentUser(authenticatedUser);
    try {
      await loadDashboardData();
    } catch (err) {
      console.error("Failed to load initial dashboard data:", err);
    }
    setView("dashboard");
  };

  const handleLogout = async () => {
    try {
      if (getSessionToken()) {
        await authApi.logout();
      }
    } catch {
      // ignore network error on logout
    }
    setSessionToken(null);
    setCurrentUser(null);
    setProjects([]);
    setInvitations([]);
    setActiveProject(null);
    setCurrentFiles([]);
    setSelectedFile(null);
    setSelectedSymbol(null);
    setIntentLogs([]);
    setExecutions([]);
    setAuthMode("login");
    setView("landing");
  };

  // Repositories & Invitations
  const handleCreateProject = async (payload) => {
    const res = await projectsApi.create(payload);
    setProjects((prev) => [res.project, ...prev]);
    return res.project;
  };

  const handleInviteTeammate = async (projectId, payload) => {
    const res = await projectsApi.invite(projectId, payload);
    setInvitations((prev) => [res.invitation, ...prev]);
    return res.invitation;
  };

  const handleRequestJoin = async (project) => {
    const res = await projectsApi.requestJoin(project.id, { role: "Editor" });
    setInvitations((prev) => [res.invitation, ...prev]);
    return res.invitation;
  };

  const handleUpdateMemberRole = async (projectId, memberId, payload) => {
    const res = await projectsApi.updateMemberRole(projectId, memberId, payload);
    setProjects((prev) => prev.map((p) => (p.id === projectId ? res.project : p)));
    return res.project;
  };

  const handleAcceptInvite = async (inv) => {
    const res = await invitationsApi.respond(inv.id, "accept");
    setInvitations((prev) =>
      prev.map((i) => (i.id === inv.id ? res.invitation : i))
    );
    await loadDashboardData();
  };

  const handleDeclineInvite = async (invId) => {
    const res = await invitationsApi.respond(invId, "decline");
    setInvitations((prev) =>
      prev.map((i) => (i.id === invId ? res.invitation : i))
    );
  };

  // Workspace & Files
  const handleOpenWorkspace = async (project) => {
    setActiveProject(project);
    const effectiveRole =
      project.currentUserRole ||
      (project.ownerId === currentUser?.id ? "Owner" : "Viewer");
    setProjectRole(effectiveRole);
    setView("workspace");

    try {
      const [filesRes, logsRes, execRes] = await Promise.all([
        filesApi.list(project.id),
        telemetryApi.listIntentLogs(project.id),
        telemetryApi.listExecutions(project.id),
      ]);
      const loadedFiles = filesRes.files || [];
      setProjectRole(filesRes.role || effectiveRole);
      setCurrentFiles(loadedFiles);
      setSelectedFile(loadedFiles[0] || null);
      setSelectedSymbol(loadedFiles[0]?.symbols?.[0] || null);
      setIntentLogs(logsRes.logs || []);
      setExecutions(execRes.executions || []);
    } catch (err) {
      setLastError({
        type: "API_ERROR",
        message: err.message || "Failed to load repository workspace.",
      });
    }
  };

  const handleCreateFile = async (filePath) => {
    if (!activeProject) return;
    try {
      const res = await filesApi.create(activeProject.id, { filePath });
      const newFile = res.file;
      setCurrentFiles((prev) => [
        newFile,
        ...prev.filter((f) => f.filePath !== newFile.filePath),
      ]);
      setSelectedFile(newFile);
      setSelectedSymbol(newFile.symbols?.[0] || null);
    } catch (err) {
      setLastError({ type: "RBAC_OR_FILE_ERROR", message: err.message });
    }
  };

  const handleCreateFolder = async (folderName) => {
    if (!activeProject) return;
    await handleCreateFile(`${folderName}/README.md`);
  };

  const handleDeleteFile = async (filePath) => {
    if (!activeProject) return;
    try {
      await filesApi.deleteByPath(activeProject.id, filePath);
      setCurrentFiles((prev) => {
        const updated = prev.filter((f) => f.filePath !== filePath);
        if (selectedFile?.filePath === filePath) {
          setSelectedFile(updated[0] || null);
          setSelectedSymbol(updated[0]?.symbols?.[0] || null);
        }
        return updated;
      });
    } catch (err) {
      setLastError({ type: "RBAC_OR_FILE_ERROR", message: err.message });
    }
  };

  const handleUpdateFileCode = (filePath, newCode) => {
    if (!activeProject || !filePath) return;
    if (projectRole !== "Owner" && projectRole !== "Editor") return;

    const targetFile = currentFiles.find((f) => f.filePath === filePath);
    const language = targetFile?.language || inferLanguage(filePath);
    const symbols = extractSymbolsFromFile(filePath, newCode, language);

    setCurrentFiles((prev) =>
      prev.map((f) =>
        f.filePath === filePath ? { ...f, code: newCode, symbols } : f
      )
    );
    if (selectedFile?.filePath === filePath) {
      setSelectedFile((prev) => ({ ...prev, code: newCode, symbols }));
    }

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const projectId = activeProject.id;
    saveTimerRef.current = setTimeout(() => {
      filesApi
        .updateByPath(projectId, {
          filePath,
          language,
          code: newCode,
          symbols,
        })
        .catch((err) => {
          setLastError({ type: "SAVE_ERROR", message: err.message });
        });
    }, 450);
  };

  const handleRecordExecution = async (execPayload) => {
    if (!activeProject) return;
    try {
      const res = await telemetryApi.recordExecution(activeProject.id, execPayload);
      setExecutions((prev) => [res.execution, ...prev]);
    } catch (err) {
      setLastError({ type: "EXECUTION_LOG_ERROR", message: err.message });
    }
  };

  const handleOpenAcquire = (file, symbol) => {
    setSelectedFile(file);
    setSelectedSymbol(symbol);
    setModalMode("ACQUIRE");
    setModalOpen(true);
  };

  const handleOpenHandover = (symbol, activeLock) => {
    setSelectedSymbol(symbol);
    setTargetLock(activeLock);
    setModalMode("REQUEST_HANDOVER");
    setModalOpen(true);
  };

  const handleNavigateToSymbol = (symbolPath) => {
    for (const f of currentFiles) {
      const found = f.symbols?.find((s) => s.symbolPath === symbolPath);
      if (found) {
        setSelectedFile(f);
        setSelectedSymbol(found);
        break;
      }
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen w-screen bg-[#0F172A] text-slate-200 flex flex-col items-center justify-center space-y-3">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center animate-pulse">
          <Layers className="h-5 w-5 text-white" />
        </div>
        <p className="text-xs text-slate-400 font-mono">Restoring DevSync session...</p>
      </div>
    );
  }

  // Landing Page
  if (!currentUser && view === "landing") {
    return (
      <Hero
        onGetStarted={() => {
          setAuthMode("signup");
          setView("auth");
        }}
        onSignIn={() => {
          setAuthMode("login");
          setView("auth");
        }}
      />
    );
  }

  // Authentication Page
  if (!currentUser || view === "auth") {
    return (
      <AuthPage
        initialMode={authMode}
        onAuthSuccess={handleAuthSuccess}
        onBackToWorkspace={null}
      />
    );
  }

  // Dashboard
  if (view === "dashboard") {
    return (
      <>
        <IncomingHandoverBanner
          alert={handoverAlert}
          onAccept={(requestId, symbolPath, note) => {
            respondHandover(requestId, symbolPath, true, note);
          }}
          onDecline={(requestId, symbolPath) => {
            respondHandover(requestId, symbolPath, false);
          }}
        />
        <Dashboard
          currentUser={currentUser}
          projects={projects}
          onCreateProject={handleCreateProject}
          onInviteTeammate={handleInviteTeammate}
          onRequestJoin={handleRequestJoin}
          onUpdateMemberRole={handleUpdateMemberRole}
          invitations={invitations}
          onAcceptInvite={handleAcceptInvite}
          onDeclineInvite={handleDeclineInvite}
          onOpenWorkspace={handleOpenWorkspace}
          onNavigateProfile={() => setView("profile")}
          onLogout={handleLogout}
          isConnected={isConnected}
        />
      </>
    );
  }

  // Profile Page
  if (view === "profile") {
    return (
      <>
        <IncomingHandoverBanner
          alert={handoverAlert}
          onAccept={(requestId, symbolPath, note) => {
            respondHandover(requestId, symbolPath, true, note);
          }}
          onDecline={(requestId, symbolPath) => {
            respondHandover(requestId, symbolPath, false);
          }}
        />
        <ProfilePage
          currentUser={currentUser}
          onUpdateUser={handleUpdateUser}
          onBackToWorkspace={activeProject ? () => setView("workspace") : null}
          onNavigateDashboard={() => setView("dashboard")}
          onLogout={handleLogout}
          locks={locks}
          onReleaseLock={releaseLock}
          isConnected={isConnected}
        />
      </>
    );
  }

  // Main DevSync Workspace
  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0F172A] text-slate-100 font-sans">
      <Header
        isConnected={isConnected}
        currentUser={currentUser}
        onSelectUser={handleUpdateUser}
        locks={locks}
        onRefresh={refreshState}
        onNavigateProfile={() => setView("profile")}
        onNavigateDashboard={async () => {
          await loadDashboardData().catch(() => {});
          setView("dashboard");
        }}
        activeProject={activeProject}
        onNavigateAuth={(mode) => {
          setAuthMode(mode);
          setView("auth");
        }}
        onLogout={handleLogout}
        currentView={view}
      />

      <IncomingHandoverBanner
        alert={handoverAlert}
        onAccept={(requestId, symbolPath, note) => {
          respondHandover(requestId, symbolPath, true, note);
        }}
        onDecline={(requestId, symbolPath) => {
          respondHandover(requestId, symbolPath, false);
        }}
      />

      {lastError && (
        <div className="bg-rose-950/90 border-b border-rose-500 px-4 py-2 flex items-center justify-between text-xs text-rose-200 animate-in slide-in-from-top-1">
          <div className="flex items-center space-x-2">
            <AlertCircle className="h-4 w-4 text-rose-400" />
            <span className="font-semibold">{lastError.type}:</span>
            <span>
              {lastError.reason === "ALREADY_LOCKED"
                ? `Conflict: Symbol is already locked by ${
                    lastError.holder?.ownerName || "another developer"
                  }`
                : lastError.reason === "ALREADY_HOLDING_LOCK"
                  ? "Policy: You already hold a lock on another symbol. Release it first or wait for expiration."
                  : lastError.message || lastError.reason || "Operation failed"}
            </span>
          </div>

          <button
            onClick={() => setLastError(null)}
            className="text-rose-400 hover:text-white p-0.5 rounded cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <CallGraphAlert
        selectedSymbol={selectedSymbol}
        locks={locks}
        files={currentFiles}
        currentUser={currentUser}
        onOpenHandover={handleOpenHandover}
        onNavigateToSymbol={handleNavigateToSymbol}
      />

      <div className="flex-1 flex overflow-hidden">
        <SymbolTree
          files={currentFiles}
          activeProject={activeProject}
          locks={locks}
          selectedFile={selectedFile}
          selectedSymbol={selectedSymbol}
          onSelectFile={(f) => {
            setSelectedFile(f);
            setSelectedSymbol(f.symbols?.[0] || null);
          }}
          onSelectSymbol={(f, s) => {
            setSelectedFile(f);
            setSelectedSymbol(s);
          }}
          onCreateFile={handleCreateFile}
          onCreateFolder={handleCreateFolder}
          onDeleteFile={handleDeleteFile}
          currentUser={currentUser}
          projectRole={projectRole}
        />

        <CodeCanvas
          file={selectedFile}
          selectedSymbol={selectedSymbol}
          locks={locks}
          currentUser={currentUser}
          projectRole={projectRole}
          onOpenAcquire={handleOpenAcquire}
          onOpenHandover={handleOpenHandover}
          onReleaseLock={releaseLock}
          onUpdateCode={(newCode) =>
            handleUpdateFileCode(selectedFile?.filePath, newCode)
          }
        />
      </div>

      <BottomDrawer
        events={events}
        intentLogs={intentLogs}
        executions={executions}
        activeFile={selectedFile}
        activeProject={activeProject}
        files={currentFiles}
        projectRole={projectRole}
        onRecordExecution={handleRecordExecution}
      />

      <HandoverModal
        isOpen={modalOpen}
        mode={modalMode}
        file={selectedFile}
        symbol={selectedSymbol}
        activeLock={targetLock}
        currentUser={currentUser}
        onClose={() => setModalOpen(false)}
        onAcquire={acquireLock}
        onRequestHandover={requestHandover}
      />
    </div>
  );
}

export default App;
