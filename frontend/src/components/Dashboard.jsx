import React, { useEffect, useState } from "react";
import {
  Plus,
  FolderGit2,
  Users,
  Lock,
  Globe,
  Search,
  UserPlus,
  Check,
  X,
  ArrowRight,
  Mail,
  Sparkles,
  Layers,
  LogOut,
  Bell,
  Clock,
  CheckCircle2,
  AlertCircle,
  SendHorizontal,
  Eye,
  Moon,
  Sun,
  Zap,
} from "lucide-react";

import "../styles/Dashboard.css";

export function Dashboard({
  currentUser,
  projects = [],
  onCreateProject,
  onInviteTeammate,
  onRequestJoin,
  onUpdateMemberRole,
  invitations = [],
  onAcceptInvite,
  onDeclineInvite,
  onOpenWorkspace,
  onNavigateProfile,
  onLogout,
  isConnected,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [isDarkMode, setIsDarkMode] = useState(
    () => document.documentElement.dataset.theme === "dark"
  );

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [selectedProjectForInvite, setSelectedProjectForInvite] =
    useState(null);
  const [manageTeamProject, setManageTeamProject] = useState(null);

  const [repoName, setRepoName] = useState("");
  const [repoDesc, setRepoDesc] = useState("");
  const [repoLanguage, setRepoLanguage] = useState("Python / Node.js");
  const [repoVisibility, setRepoVisibility] = useState("private");
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const [inviteTargetUser, setInviteTargetUser] = useState("");
  const [inviteRole, setInviteRole] = useState("Editor");
  const [inviteNote, setInviteNote] = useState("");
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [isInviting, setIsInviting] = useState(false);

  const [joinRequestToast, setJoinRequestToast] = useState("");
  const [actionError, setActionError] = useState("");

 useEffect(() => {
  document.documentElement.dataset.theme = isDarkMode
    ? "dark"
    : "light";

  window.dispatchEvent(new Event("devsync-theme-change"));
}, [isDarkMode]);

  const username = currentUser?.username || "";
  const userId = currentUser?.id;
  const userName = currentUser?.name || "Developer";

  const myPendingRequests = invitations.filter((inv) => {
    if (inv.status !== "pending") return false;

    const curUser = username.toLowerCase();
    const curEmail = (currentUser?.email || "").toLowerCase();
    const toUser = (inv.toUsername || "").toLowerCase();
    const toEmail = (inv.toEmail || "").toLowerCase();

    return (
      (inv.toUserId && inv.toUserId === userId) ||
      (toUser && toUser === curUser) ||
      (toEmail && toEmail === curEmail)
    );
  });

  const visibleProjects = projects.filter((project) => {
    const isOwner =
      project.ownerId === userId ||
      project.ownerUsername === username;

    const isCollaborator = project.collaborators?.some(
      (collaborator) =>
        collaborator.id === userId ||
        collaborator.username === username
    );

    const isPublic = project.visibility === "public";

    // Private repositories are only visible to owners
    // and accepted collaborators.
    if (!isOwner && !isCollaborator && !isPublic) {
      return false;
    }

    const search = searchQuery.toLowerCase();

    const matchesSearch =
      (project.name || "").toLowerCase().includes(search) ||
      (project.description || "").toLowerCase().includes(search) ||
      (project.language || "").toLowerCase().includes(search);

    if (!matchesSearch) return false;

    if (filterType === "owned") return isOwner;
    if (filterType === "shared") return !isOwner && isCollaborator;
    if (filterType === "public") {
      return isPublic && !isOwner && !isCollaborator;
    }

    return true;
  });

  const ownedProjects = visibleProjects.filter(
    (project) =>
      project.ownerId === userId ||
      project.ownerUsername === username
  );

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    setCreateError("");

    if (!repoName.trim()) {
      setCreateError("Repository name is required.");
      return;
    }

    setIsCreating(true);
    try {
      await onCreateProject?.({
        name: repoName.trim(),
        description: repoDesc.trim() || "No description provided.",
        language: repoLanguage,
        visibility: repoVisibility,
        defaultBranch: "main",
      });

      setShowCreateModal(false);
      setRepoName("");
      setRepoDesc("");
      setRepoLanguage("Python / Node.js");
      setRepoVisibility("private");
    } catch (err) {
      setCreateError(err.message || "Failed to create repository.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleOpenInvite = (project) => {
    setSelectedProjectForInvite(project);
    setInviteTargetUser("");
    setInviteRole("Editor");
    setInviteNote("");
    setInviteError("");
    setInviteSuccess(false);
    setShowInviteModal(true);
  };

  const handleSendInviteSubmit = async (event) => {
    event.preventDefault();
    setInviteError("");

    if (!inviteTargetUser.trim()) {
      setInviteError("Please enter a username or email.");
      return;
    }

    if (!selectedProjectForInvite) {
      setInviteError("Please select a repository.");
      return;
    }

    setIsInviting(true);
    try {
      await onInviteTeammate?.(selectedProjectForInvite.id, {
        target: inviteTargetUser.trim(),
        role: inviteRole,
        note: inviteNote.trim(),
      });
      setInviteSuccess(true);

      setTimeout(() => {
        setShowInviteModal(false);
        setInviteSuccess(false);
      }, 1200);
    } catch (err) {
      setInviteError(err.message || "Failed to send invitation.");
    } finally {
      setIsInviting(false);
    }
  };

  const handleRequestToJoin = async (project) => {
    setActionError("");
    try {
      await onRequestJoin?.(project);
      setJoinRequestToast(
        `Join request sent to @${project.ownerUsername} for "${project.name}"!`
      );
      setTimeout(() => setJoinRequestToast(""), 4000);
    } catch (err) {
      setActionError(err.message || "Failed to send join request.");
    }
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setCreateError("");
  };

  const closeInviteModal = () => {
    setShowInviteModal(false);
    setInviteError("");
    setInviteSuccess(false);
  };

  return (
    <div className="dashboard-shell">
      {/* NAVIGATION */}
      <header className="dashboard-header">
        <div className="dashboard-header-left">
          <div className="dashboard-brand">
            <div className="dashboard-logo-mark">
              <Layers size={21} />
            </div>

            <div className="dashboard-brand-copy">
              <span className="dashboard-brand-name">DevSync</span>
              <span className="dashboard-hub-pill">HUB</span>
            </div>
          </div>

          <div className="dashboard-nav-divider" />

          <div className="dashboard-connection">
            <span
              className={`connection-dot ${
                isConnected ? "online" : "offline"
              }`}
            />
            <span>
              {isConnected
                ? "Node connected"
                : "Connection offline"}
            </span>
          </div>
        </div>

        <div className="dashboard-header-actions">
          {myPendingRequests.length > 0 && (
            <div className="dashboard-notification-pill">
              <Bell size={15} />
              <span>
                {myPendingRequests.length} Pending
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="dashboard-primary-button"
          >
            <Plus size={17} />
            <span>New Repository</span>
          </button>

          <button
            type="button"
            onClick={onNavigateProfile}
            className="dashboard-profile-button"
            title="Open Developer Profile"
          >
            <div
              className="dashboard-profile-avatar"
              style={{
                backgroundColor:
                  currentUser?.avatarColor || "#B98B6E",
              }}
            >
              {userName[0]?.toUpperCase() || "U"}
            </div>

            <div className="dashboard-profile-copy">
              <span>{userName}</span>
              {username && <small>@{username}</small>}
            </div>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="dashboard-icon-button"
            title="Sign Out"
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>

          <button
            type="button"
            onClick={() => setIsDarkMode((value) => !value)}
            className="dashboard-theme-toggle"
            title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
            <span>{isDarkMode ? "Light mode" : "Dark mode"}</span>
          </button>
        </div>
      </header>

      <main className="dashboard-main">
        {/* SUCCESS & ERROR TOASTS */}
        {joinRequestToast && (
          <div className="dashboard-toast">
            <div>
              <CheckCircle2 size={18} />
              <span>{joinRequestToast}</span>
            </div>

            <button
              type="button"
              onClick={() => setJoinRequestToast("")}
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        )}
        {actionError && (
          <div className="dashboard-toast" style={{ borderColor: "#ef4444" }}>
            <div>
              <AlertCircle size={18} />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError("")}
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* HERO SECTION */}
        <section className="dashboard-hero">
          <div className="hero-grid-pattern" />
          <div className="hero-glow hero-glow-one" />
          <div className="hero-glow hero-glow-two" />

          <div className="hero-content">
            <div className="hero-left">
              <div className="hero-eyebrow">
                <span className="hero-live-dot" />
                <Sparkles size={14} />
                YOUR DEVELOPER COMMAND CENTRE
              </div>

              <h1>
                Build together.
                <br />
                <span>Ship better.</span>
              </h1>

              <p className="hero-description">
                Welcome back, <strong>{userName}</strong>. Your
                workspace is ready. Pick up where you left off
                and bring your next idea to life.
              </p>

              <div className="hero-actions">
                <button
                  type="button"
                  className="hero-primary-btn"
                  onClick={() => setShowCreateModal(true)}
                >
                  <Plus size={17} />
                  Create a repository
                  <ArrowRight size={16} />
                </button>

                <div className="hero-connection">
                  <span
                    className={`connection-dot ${
                      isConnected ? "online" : "offline"
                    }`}
                  />
                  {isConnected
                    ? "All systems operational"
                    : "Currently offline"}
                </div>
              </div>

              <div className="hero-stats">
                <div className="hero-stat">
                  <span className="hero-stat-number">
                    {visibleProjects.length}
                  </span>
                  <span className="hero-stat-label">
                    Accessible repositories
                  </span>
                </div>

                <div className="hero-stat-divider" />

                <div className="hero-stat">
                  <span className="hero-stat-number">
                    {ownedProjects.length}
                  </span>
                  <span className="hero-stat-label">
                    Your repositories
                  </span>
                </div>

                <div className="hero-stat-divider" />

                <div className="hero-stat">
                  <span className="hero-stat-number">
                    {myPendingRequests.length}
                  </span>
                  <span className="hero-stat-label">
                    Pending actions
                  </span>
                </div>
              </div>
            </div>

            {/* DECORATIVE EDITOR PREVIEW */}
            <div className="hero-preview">
              <div className="preview-window">
                <div className="preview-topbar">
                  <div className="preview-dots">
                    <span />
                    <span />
                    <span />
                  </div>

                  <span className="preview-filename">
                    devsync / workspace
                  </span>

                  <span className="preview-status">LIVE</span>
                </div>

                <div className="preview-body">
                  <div className="preview-sidebar">
                    <div className="preview-sidebar-icon active">
                      <FolderGit2 size={16} />
                    </div>
                    <div className="preview-sidebar-icon">
                      <Users size={16} />
                    </div>
                    <div className="preview-sidebar-icon">
                      <Layers size={16} />
                    </div>
                  </div>

                  <div className="preview-editor">
                    <div className="preview-breadcrumb">
                      src / collaboration.js
                    </div>

                    <div className="code-line">
                      <span className="line-no">01</span>
                      <span className="code-purple">const</span>{" "}
                      <span className="code-blue">workspace</span> = {"{"}
                    </div>

                    <div className="code-line">
                      <span className="line-no">02</span>
                      &nbsp;&nbsp;team:{" "}
                      <span className="code-green">"together"</span>,
                    </div>

                    <div className="code-line">
                      <span className="line-no">03</span>
                      &nbsp;&nbsp;sync:{" "}
                      <span className="code-orange">true</span>,
                    </div>

                    <div className="code-line">
                      <span className="line-no">04</span>
                      &nbsp;&nbsp;creativity:{" "}
                      <span className="code-green">"unlimited"</span>
                    </div>

                    <div className="code-line">
                      <span className="line-no">05</span>
                      {"};"}
                    </div>

                    <div className="code-line code-spacer">
                      <span className="line-no">06</span>
                    </div>

                    <div className="code-line">
                      <span className="line-no">07</span>
                      <span className="code-purple">await</span>{" "}
                      <span className="code-blue">
                        buildSomethingGreat
                      </span>
                      ();
                    </div>

                    <div className="preview-cursor">
                      <span />
                      <small>you</small>
                    </div>
                  </div>
                </div>

                <div className="preview-footer">
                  <span>
                    <span className="connection-dot online" />
                    Workspace connected
                  </span>
                  <span>main*</span>
                </div>
              </div>

              <div className="floating-chip chip-collab">
                <Users size={15} />
                <span>Built for collaboration</span>
              </div>

              <div className="floating-chip chip-sync">
                <span className="chip-sync-icon">
                  <Zap size={14} />
                </span>
                <span>Real-time sync</span>
              </div>
            </div>
          </div>
        </section>

        {/* PENDING REQUESTS */}
        {myPendingRequests.length > 0 && (
          <section className="dashboard-pending-section">
            <div className="section-heading">
              <div>
                <div className="section-icon">
                  <Mail size={17} />
                </div>
                <div>
                  <h2>
                    Pending Action Items
                    <span className="section-count">
                      {myPendingRequests.length}
                    </span>
                  </h2>
                  <p>Review your invitations and join requests.</p>
                </div>
              </div>

              <span className="section-side-note">
                Accept to grant or gain access
              </span>
            </div>

            <div className="pending-grid">
              {myPendingRequests.map((request) => {
                const isJoinRequest =
                  request.type === "join_request";

                return (
                  <div
                    key={request.id}
                    className="pending-card"
                  >
                    <div className="pending-card-top">
                      <div className="pending-project-icon">
                        <FolderGit2 size={17} />
                      </div>

                      <div className="pending-card-info">
                        <h3>{request.projectName}</h3>
                        <span>
                          {isJoinRequest
                            ? "Join Request"
                            : "Repository Invitation"}
                        </span>
                      </div>

                      <span
                        className={`pending-type ${
                          isJoinRequest ? "join-type" : "invite-type"
                        }`}
                      >
                        {isJoinRequest ? "Request" : "Invite"}
                      </span>
                    </div>

                    <p className="pending-description">
                      {isJoinRequest
                        ? `@${request.fromUsername} wants to join your repository as a collaborator.`
                        : request.projectDescription ||
                          "You were invited to collaborate."}
                    </p>

                    <div className="pending-from">
                      From{" "}
                      <strong>
                        @{request.fromUsername || "developer"}
                      </strong>
                      {request.fromUserName
                        ? ` (${request.fromUserName})`
                        : ""}
                      {" · "}
                      {request.createdAt || "Recently"}
                    </div>

                    <div className="pending-actions">
                      <button
                        type="button"
                        className="pending-accept"
                        onClick={() => onAcceptInvite?.(request)}
                      >
                        <Check size={15} />
                        {isJoinRequest
                          ? "Approve Request"
                          : "Accept Invitation"}
                      </button>

                      <button
                        type="button"
                        className="pending-decline"
                        onClick={() =>
                          onDeclineInvite?.(request.id)
                        }
                        title="Decline"
                        aria-label="Decline request"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* REPOSITORY TOOLBAR */}
        <section className="dashboard-toolbar">
          <div className="toolbar-heading">
            <div>
              <span className="toolbar-eyebrow">
                YOUR WORKSPACE
              </span>
              <h2>Repositories</h2>
              <p>All your accessible projects in one place.</p>
            </div>
          </div>

          <div className="toolbar-controls">
            <div className="dashboard-search">
              <Search size={17} />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) =>
                  setSearchQuery(event.target.value)
                }
                placeholder="Search repositories..."
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="dashboard-filter-tabs">
              {[
                ["all", "All"],
                ["owned", "My Repositories"],
                ["public", "Public"],
                ["shared", "Shared"],
              ].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => setFilterType(value)}
                  className={
                    filterType === value ? "active" : ""
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* REPOSITORY GRID */}
        <section className="dashboard-repo-grid">
          {visibleProjects.map((project) => {
            const isOwner =
              project.ownerId === userId ||
              project.ownerUsername === username;

            const isCollaborator = project.collaborators?.some(
              (collaborator) =>
                collaborator.id === userId ||
                collaborator.username === username
            );

            const isPublic = project.visibility === "public";
            const collaborators = project.collaborators || [];

            const hasPendingJoinRequest = invitations.some(
              (invitation) =>
                invitation.projectId === project.id &&
                invitation.type === "join_request" &&
                (invitation.fromUserId === userId ||
                  invitation.fromUsername === username) &&
                invitation.status === "pending"
            );

            return (
              <article
                key={project.id}
                className="dashboard-repo-card"
              >
                <div className="repo-card-top">
                  <div className="repo-heading">
                    <div className="dashboard-repo-icon">
                      <FolderGit2 size={20} />
                    </div>

                    <div className="repo-title-area">
                      <h3>{project.name}</h3>
                      <span>
                        @{project.ownerUsername || "user"}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`dashboard-visibility ${
                      isPublic ? "public" : "private"
                    }`}
                  >
                    {isPublic ? (
                      <Globe size={12} />
                    ) : (
                      <Lock size={12} />
                    )}
                    {isPublic ? "Public" : "Private"}
                  </span>
                </div>

                <p className="repo-description">
                  {project.description ||
                    "No description provided."}
                </p>

                <div className="repo-metadata">
                  <span>
                    <span className="language-dot" />
                    {project.language || "Not specified"}
                  </span>

                  <span className="metadata-separator">·</span>

                  <span>
                    <Clock size={13} />
                    {project.updatedAt ? new Date(project.updatedAt).toLocaleDateString() : "Active"}
                  </span>
                </div>

                <div className="repo-collaborators">
                  <div className="collaborator-list">
                    <Users size={15} />

                    <div className="avatar-stack">
                      {collaborators.slice(0, 4).map(
                        (collaborator, index) => (
                          <div
                            key={collaborator.id || index}
                            className="dashboard-avatar"
                            style={{
                              backgroundColor:
                                collaborator.avatarColor ||
                                "#B98B6E",
                            }}
                            title={`${collaborator.name || "Developer"} - ${
                              collaborator.role || "Editor"
                            }`}
                          >
                            {collaborator.name?.[0] || "U"}
                          </div>
                        )
                      )}
                    </div>

                    {collaborators.length > 4 && (
                      <span className="extra-collaborators">
                        +{collaborators.length - 4}
                      </span>
                    )}
                  </div>

                  {isOwner ? (
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <button
                        type="button"
                        className="dashboard-text-action"
                        onClick={() => setManageTeamProject(project)}
                      >
                        Roles
                      </button>
                      <button
                        type="button"
                        className="dashboard-text-action"
                        onClick={() => handleOpenInvite(project)}
                      >
                        <UserPlus size={14} />
                        Invite
                      </button>
                    </div>
                  ) : (
                    <span className="extra-collaborators">
                      {project.currentUserRole || (isCollaborator ? "Editor" : "Viewer")}
                    </span>
                  )}
                </div>

                <div className="repo-card-footer">
                  {isOwner || isCollaborator ? (
                    <button
                      type="button"
                      className="dashboard-launch-button"
                      onClick={() => onOpenWorkspace?.(project)}
                    >
                      <span>Launch Editor</span>
                      <ArrowRight size={16} />
                    </button>
                  ) : isPublic ? (
                    hasPendingJoinRequest ? (
                      <div className="join-pending">
                        <Clock size={15} />
                        Join request pending
                      </div>
                    ) : (
                      <div className="public-repo-actions">
                        <button
                          type="button"
                          className="request-join-button"
                          onClick={() =>
                            handleRequestToJoin(project)
                          }
                        >
                          <SendHorizontal size={14} />
                          Request to Join
                        </button>

                        <button
                          type="button"
                          className="preview-button"
                          onClick={() =>
                            onOpenWorkspace?.(project)
                          }
                          title="Preview repository"
                        >
                          <Eye size={15} />
                          Preview
                        </button>
                      </div>
                    )
                  ) : null}
                </div>
              </article>
            );
          })}

          {/* CREATE REPOSITORY TILE */}
          <button
            type="button"
            className="dashboard-create-tile"
            onClick={() => setShowCreateModal(true)}
          >
            <div className="dashboard-create-icon">
              <Plus size={24} />
            </div>

            <h3>Create New Repository</h3>

            <p>
              Start a new project and collaborate with your team
              using real-time synchronization.
            </p>

            <span className="create-tile-link">
              Get started <ArrowRight size={15} />
            </span>
          </button>

          {visibleProjects.length === 0 && (
            <div className="dashboard-empty-state">
              <div className="empty-state-icon">
                <FolderGit2 size={27} />
              </div>

              <h3>No repositories found</h3>

              <p>
                {searchQuery
                  ? "Try changing your search or selected filter."
                  : "Create your first repository to get started."}
              </p>

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setFilterType("all");
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </section>
      </main>

      {/* CREATE REPOSITORY MODAL */}
      {showCreateModal && (
        <div
          className="dashboard-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCreateModal();
            }
          }}
        >
          <div
            className="dashboard-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-modal-title"
          >
            <div className="modal-header">
              <div className="modal-heading-icon">
                <FolderGit2 size={19} />
              </div>

              <div>
                <h2 id="create-modal-title">
                  Create Repository
                </h2>
                <p>Set up your next development project.</p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={closeCreateModal}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div className="modal-error">
                <AlertCircle size={16} />
                {createError}
              </div>
            )}

            <form
              className="dashboard-form"
              onSubmit={handleCreateSubmit}
            >
              <label>
                Repository Name
                <input
                  type="text"
                  value={repoName}
                  onChange={(event) =>
                    setRepoName(event.target.value)
                  }
                  placeholder="e.g. order-processing-service"
                  autoFocus
                />
              </label>

              <label>
                Description
                <textarea
                  value={repoDesc}
                  onChange={(event) =>
                    setRepoDesc(event.target.value)
                  }
                  placeholder="Briefly describe your project..."
                  rows={3}
                />
              </label>

              <div className="modal-form-grid">
                <label>
                  Language / Tech Stack
                  <select
                    value={repoLanguage}
                    onChange={(event) =>
                      setRepoLanguage(event.target.value)
                    }
                  >
                    <option value="Python / Node.js">
                      Python / Node.js
                    </option>
                    <option value="TypeScript / React">
                      TypeScript / React
                    </option>
                    <option value="Go / gRPC">Go / gRPC</option>
                    <option value="Rust">Rust</option>
                  </select>
                </label>

                <label>
                  Visibility
                  <select
                    value={repoVisibility}
                    onChange={(event) =>
                      setRepoVisibility(event.target.value)
                    }
                  >
                    <option value="private">Private</option>
                    <option value="public">Public</option>
                  </select>
                </label>
              </div>

              <p className="modal-helper">
                Private repositories are visible only to their
                owners and accepted collaborators.
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="modal-cancel"
                  onClick={closeCreateModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="modal-submit"
                >
                  <Plus size={16} />
                  Create Repository
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVITE TEAMMATE MODAL */}
      {showInviteModal && selectedProjectForInvite && (
        <div
          className="dashboard-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeInviteModal();
            }
          }}
        >
          <div
            className="dashboard-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-modal-title"
          >
            <div className="modal-header">
              <div className="modal-heading-icon">
                <UserPlus size={19} />
              </div>

              <div>
                <h2 id="invite-modal-title">
                  Invite Teammate
                </h2>
                <p>
                  Add a collaborator to{" "}
                  <strong>
                    {selectedProjectForInvite.name}
                  </strong>
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={closeInviteModal}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {inviteSuccess ? (
              <div className="invite-success">
                <div className="success-icon">
                  <CheckCircle2 size={27} />
                </div>

                <h3>Invitation sent!</h3>

                <p>
                  Your teammate can accept the invitation from
                  their DevSync dashboard.
                </p>
              </div>
            ) : (
              <form
                className="dashboard-form"
                onSubmit={handleSendInviteSubmit}
              >
                {inviteError && (
                  <div className="modal-error">
                    <AlertCircle size={16} />
                    {inviteError}
                  </div>
                )}

                <label>
                  Teammate Username or Email
                  <input
                    type="text"
                    value={inviteTargetUser}
                    onChange={(event) =>
                      setInviteTargetUser(event.target.value)
                    }
                    placeholder="@username or email@example.com"
                    autoFocus
                  />
                </label>

                <label>
                  Access Permission
                  <select
                    value={inviteRole}
                    onChange={(event) =>
                      setInviteRole(event.target.value)
                    }
                  >
                    <option value="Editor">
                      Editor (Edit Files, Locks &amp; Run)
                    </option>
                    <option value="Viewer">Viewer (Read-Only)</option>
                  </select>
                </label>

                <label>
                  Personal Message (Optional)
                  <input
                    type="text"
                    value={inviteNote}
                    onChange={(event) =>
                      setInviteNote(event.target.value)
                    }
                    placeholder="Add a short invitation message..."
                  />
                </label>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="modal-cancel"
                    onClick={closeInviteModal}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="modal-submit"
                  >
                    <UserPlus size={16} />
                    Send Invitation
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      {/* MANAGE ACCESS ROLES MODAL (OWNER ONLY) */}
      {manageTeamProject && (
        <div
          className="dashboard-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setManageTeamProject(null);
            }
          }}
        >
          <div className="dashboard-modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div className="modal-heading-icon">
                <Users size={19} />
              </div>
              <div>
                <h2>Manage Access Roles</h2>
                <p>{manageTeamProject.name}</p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setManageTeamProject(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "260px", overflowY: "auto" }}>
              {(projects.find((p) => p.id === manageTeamProject.id)?.collaborators || manageTeamProject.collaborators || []).map((member) => {
                const isProjOwner = member.role === "Owner" || member.id === manageTeamProject.ownerId;
                return (
                  <div
                    key={member.id || member.username}
                    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.2)" }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: "13px" }}>{member.name}</div>
                      <div style={{ fontSize: "11px", opacity: 0.7 }}>@{member.username}</div>
                    </div>
                    {isProjOwner ? (
                      <span style={{ fontSize: "11px", fontWeight: 600 }}>Owner</span>
                    ) : (
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <select
                          value={member.role}
                          onChange={async (e) => {
                            await onUpdateMemberRole?.(manageTeamProject.id, member.id, { role: e.target.value });
                          }}
                          style={{ padding: "4px 8px", borderRadius: "6px", fontSize: "12px" }}
                        >
                          <option value="Editor">Editor</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                        <button
                          type="button"
                          className="modal-cancel"
                          onClick={async () => {
                            await onUpdateMemberRole?.(manageTeamProject.id, member.id, { action: "remove" });
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}