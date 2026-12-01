
import React, { useState } from "react";
import {
  User,
  Mail,
  Briefcase,
  Shield,
  Lock,
  Key,
  Copy,
  Check,
  ArrowLeft,
  LogOut,
  CheckCircle2,
  Layers,
  Activity,
  Save,
  Globe,
  Github,
  Clock3,
  Sparkles,
  Wifi,
  Code2,
  AtSign,
  ArrowUpRight,
} from "lucide-react";
import "./ProfilePage.css";
import EditorTopbar from "./EditorTopbar";

const AVATAR_COLORS = [
  { name: "Copper", hex: "#B98B6E" },
  { name: "Charcoal", hex: "#454B50" },
  { name: "Forest", hex: "#398568" },
  { name: "Olive", hex: "#8A8B58" },
  { name: "Terracotta", hex: "#B96F59" },
  { name: "Sand", hex: "#C6A77D" },
  { name: "Slate", hex: "#647786" },
  { name: "Rosewood", hex: "#986B72" },
];

export function ProfilePage({
  currentUser,
  onUpdateUser,
  onBackToWorkspace,
  onNavigateDashboard,
  onLogout,
  locks = [],
  onReleaseLock,
  isConnected,
}) {
  const user = currentUser || {};
  const displayName = user.name || "Developer";

  const [isDarkMode, setIsDarkMode] = useState(
  () => document.documentElement.getAttribute("data-theme") === "dark"
);

const handleThemeToggle = () => {
  const nextTheme = !isDarkMode;

  setIsDarkMode(nextTheme);
  document.documentElement.setAttribute(
    "data-theme",
    nextTheme ? "dark" : "light"
  );
};

  const [name, setName] = useState(displayName);
  const [username, setUsername] = useState(
    user.username ||
      displayName.toLowerCase().replace(/[^a-z0-9_]/g, "_")
  );
  const [email, setEmail] = useState(user.email || "");
  const [role, setRole] = useState(user.role || "Developer");
  const [avatarColor, setAvatarColor] = useState(
    user.avatarColor || "#B98B6E"
  );

  const [copied, setCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const myLock = locks.find((lock) => lock.ownerId === user.id);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(String(user.id || ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaveError("");
    setSaveSuccess(false);
    setIsSaving(true);
    try {
      await onUpdateUser?.({
        name: name.trim() || user.name,
        username: username
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, ""),
        email: email.trim(),
        role: role.trim() || "Developer",
        avatarColor,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      setSaveError(err.message || "Failed to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const initials = (name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    
    <div className="profile-shell">
      {/* Navigation */}
      <header className="profile-header">
        <div className="profile-header-left">
          <div className="profile-brand">
            <div className="profile-logo">
              <Layers size={21} />
            </div>

            <div className="profile-brand-copy">
              <span className="profile-brand-name">DevSync</span>
              <span className="profile-brand-label">DEVELOPER HUB</span>
            </div>
          </div>

          <div className="profile-nav-divider" />

          <nav className="profile-navigation">
            {onNavigateDashboard && (
              <button
                type="button"
                className="profile-nav-link"
                onClick={onNavigateDashboard}
              >
                <ArrowLeft size={15} />
                <span>Dashboard</span>
              </button>
            )}

            {onBackToWorkspace && (
              <button
                type="button"
                className="profile-nav-link"
                onClick={onBackToWorkspace}
              >
                <Code2 size={15} />
                <span>Code Editor</span>
              </button>
            )}
          </nav>
        </div>

        <div className="profile-header-right">
          <div className="profile-header-status">
            <span
              className={`profile-status-dot ${
                isConnected ? "online" : "offline"
              }`}
            />
            <span>{isConnected ? "Connected" : "Offline"}</span>
          </div>

          <button
            type="button"
            className="profile-signout-button"
            onClick={onLogout}
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="profile-main">
        {/* Page heading */}
        <section className="profile-page-heading">
          <div>
            <div className="profile-eyebrow">
              <Sparkles size={13} />
              DEVELOPER ACCOUNT
            </div>

            <h1>
              Your <span>Profile.</span>
            </h1>

            <p>
              Manage your developer identity, account preferences and
              collaboration activity.
            </p>
          </div>

          <div className="profile-heading-status">
            <span className="profile-status-dot online" />
            Developer workspace
          </div>
        </section>

        {/* Save confirmation & error */}
        {saveSuccess && (
          <div className="profile-toast">
            <CheckCircle2 size={18} />
            <span>Your profile changes have been saved to MongoDB.</span>
          </div>
        )}
        {saveError && (
          <div className="profile-toast" style={{ borderColor: "#ef4444", color: "#fecaca" }}>
            <span>{saveError}</span>
          </div>
        )}

        {/* Identity hero */}
        <section className="profile-identity-card">
          <div className="profile-identity-decoration" />
          <div className="profile-identity-grid" />

          <div className="profile-identity-content">
            <div className="profile-identity-main">
              <div
                className="profile-avatar-large"
                style={{ backgroundColor: avatarColor }}
              >
                {initials}
                <span className="profile-avatar-online" />
              </div>

              <div className="profile-identity-copy">
                <div className="profile-identity-kicker">
                  DEVSYNC MEMBER
                </div>

                <h2>{name || "Your Name"}</h2>

                <div className="profile-username">
                  <AtSign size={13} />
                  {username || "your_username"}
                </div>

                <div className="profile-identity-tags">
                  <span className="profile-role-tag">
                    <Briefcase size={12} />
                    {role || "Developer"}
                  </span>

                  <span className="profile-verified-tag">
                    <CheckCircle2 size={13} />
                    Verified Developer
                  </span>
                </div>
              </div>
            </div>

            <div className="profile-identity-side">
              <div className="profile-auth-badge">
                {user.authProvider === "google" ? (
                  <>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>Google Account</span>
                  </>
                ) : (
                  <>
                    <Mail size={15} />
                    <span>Email Account</span>
                  </>
                )}
              </div>

              <div className="profile-developer-id">
                <div>
                  <span>DEVELOPER ID</span>
                  <strong>{user.id || "Not available"}</strong>
                </div>

                <button
                  type="button"
                  onClick={handleCopyId}
                  title="Copy Developer ID"
                  aria-label="Copy Developer ID"
                >
                  {copied ? (
                    <Check size={15} />
                  ) : (
                    <Copy size={15} />
                  )}
                </button>
              </div>

              <div className="profile-connection-line">
                <Wifi size={13} />
                <span>
                  {isConnected
                    ? "Realtime connection active"
                    : "Realtime connection offline"}
                </span>
              </div>
            </div>
          </div>

          <div className="profile-identity-footer">
            <span>
              <Globe size={13} />
              Collaborative development workspace
            </span>
            <span>DEVSYNC / PROFILE</span>
          </div>
        </section>

        {/* Main content */}
        <div className="profile-content-grid">
          {/* Profile editor */}
          <section className="profile-panel profile-editor-panel">
            <div className="profile-panel-heading">
              <div className="profile-panel-icon">
                <User size={19} />
              </div>

              <div>
                <h2>Personal information</h2>
                <p>Update your public developer identity.</p>
              </div>
            </div>

            <form onSubmit={handleSave} className="profile-form">
              <div className="profile-form-grid">
                <div className="profile-field">
                  <label htmlFor="profile-name">Full name</label>
                  <div className="profile-input-wrap">
                    <User size={16} />
                    <input
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Your full name"
                      required
                    />
                  </div>
                </div>

                <div className="profile-field">
                  <label htmlFor="profile-username">Username</label>
                  <div className="profile-input-wrap">
                    <AtSign size={16} />
                    <input
                      id="profile-username"
                      type="text"
                      value={username}
                      onChange={(event) =>
                        setUsername(
                          event.target.value.replace(/[^a-zA-Z0-9_]/g, "")
                        )
                      }
                      placeholder="your_username"
                      required
                    />
                  </div>
                </div>

                <div className="profile-field profile-field-full">
                  <label htmlFor="profile-email">Email address</label>
                  <div className="profile-input-wrap">
                    <Mail size={16} />
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="developer@example.com"
                      required
                    />
                  </div>
                  <small>
                    Your email is used for your DevSync account identity.
                  </small>
                </div>

                <div className="profile-field profile-field-full">
                  <label htmlFor="profile-role">Engineering role</label>
                  <div className="profile-input-wrap">
                    <Briefcase size={16} />
                    <input
                      id="profile-role"
                      type="text"
                      value={role}
                      onChange={(event) => setRole(event.target.value)}
                      placeholder="Full Stack Developer"
                    />
                  </div>
                </div>
              </div>

              <div className="profile-color-section">
                <div className="profile-color-heading">
                  <div>
                    <h3>Avatar appearance</h3>
                    <p>Choose a color for your developer identity.</p>
                  </div>

                  <span
                    className="profile-color-preview"
                    style={{ backgroundColor: avatarColor }}
                  />
                </div>

                <div className="profile-color-options">
                  {AVATAR_COLORS.map((color) => (
                    <button
                      key={color.hex}
                      type="button"
                      title={color.name}
                      aria-label={`Select ${color.name} avatar color`}
                      aria-pressed={avatarColor === color.hex}
                      onClick={() => setAvatarColor(color.hex)}
                      className={`profile-color-option ${
                        avatarColor === color.hex ? "selected" : ""
                      }`}
                      style={{ backgroundColor: color.hex }}
                    >
                      {avatarColor === color.hex && (
                        <Check size={16} />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="profile-form-footer">
                <div className="profile-save-note">
                  <Shield size={14} />
                  Your profile settings are managed by your account.
                </div>

                <button type="submit" disabled={isSaving} className="profile-save-button">
                  <Save size={16} />
                  <span>{isSaving ? "Saving..." : "Save changes"}</span>
                  <ArrowUpRight size={15} />
                </button>
              </div>
            </form>
          </section>

          {/* Sidebar */}
          <aside className="profile-sidebar">
            {/* Account overview */}
            <section className="profile-panel profile-overview-panel">
              <div className="profile-panel-heading compact">
                <div className="profile-panel-icon">
                  <Activity size={18} />
                </div>
                <div>
                  <h2>Account overview</h2>
                  <p>Your current workspace status.</p>
                </div>
              </div>

              <div className="profile-overview-list">
                <div className="profile-overview-item">
                  <span className="profile-overview-icon">
                    <Wifi size={16} />
                  </span>
                  <div>
                    <strong>Connection</strong>
                    <small>Realtime server</small>
                  </div>
                  <span
                    className={`profile-overview-value ${
                      isConnected ? "success" : "danger"
                    }`}
                  >
                    {isConnected ? "Online" : "Offline"}
                  </span>
                </div>

                <div className="profile-overview-item">
                  <span className="profile-overview-icon">
                    <Key size={16} />
                  </span>
                  <div>
                    <strong>Active locks</strong>
                    <small>Symbols currently held</small>
                  </div>
                  <span className="profile-overview-value">
                    {myLock ? "1" : "0"}
                  </span>
                </div>

                <div className="profile-overview-item">
                  <span className="profile-overview-icon">
                    <Shield size={16} />
                  </span>
                  <div>
                    <strong>Account status</strong>
                    <small>Developer identity</small>
                  </div>
                  <span className="profile-overview-value success">
                    Active
                  </span>
                </div>
              </div>
            </section>

            {/* Active lock */}
            <section className="profile-panel profile-lock-panel">
              <div className="profile-panel-heading compact">
                <div className="profile-panel-icon copper">
                  <Lock size={18} />
                </div>
                <div>
                  <h2>Held symbol lock</h2>
                  <p>Your active editing lease.</p>
                </div>
              </div>

              {myLock ? (
                <div className="profile-lock-details">
                  <div className="profile-lock-status">
                    <span className="profile-status-dot online" />
                    LOCK ACTIVE
                  </div>

                  <h3>
                    {myLock.symbolPath?.split("::").pop() ||
                      myLock.symbolPath}
                  </h3>

                  <p className="profile-lock-file">
                    {myLock.filePath}
                  </p>

                  <div className="profile-lock-meta">
                    <span>Intent</span>
                    <strong>{myLock.intent || "Editing"}</strong>
                  </div>

                  <div className="profile-lock-meta">
                    <span>Line range</span>
                    <strong>
                      {myLock.startLine}-{myLock.endLine}
                    </strong>
                  </div>

                  {onReleaseLock && (
                    <button
                      type="button"
                      className="profile-release-button"
                      onClick={() => onReleaseLock(myLock.symbolPath)}
                    >
                      <Lock size={14} />
                      Release lock
                    </button>
                  )}
                </div>
              ) : (
                <div className="profile-no-lock">
                  <div className="profile-no-lock-icon">
                    <Lock size={23} />
                  </div>
                  <h3>No active locks</h3>
                  <p>
                    You are not currently holding a symbol lock. Open a
                    project to start collaborating.
                  </p>
                </div>
              )}
            </section>

            {/* Concurrency rules */}
            <section className="profile-panel profile-rules-panel">
              <div className="profile-panel-heading compact">
                <div className="profile-panel-icon">
                  <Shield size={18} />
                </div>
                <div>
                  <h2>Concurrency protocol</h2>
                  <p>How DevSync protects shared editing.</p>
                </div>
              </div>

              <div className="profile-rule-list">
                <div className="profile-rule">
                  <span className="profile-rule-number">01</span>
                  <div>
                    <strong>Single lock limit</strong>
                    <p>
                      One active symbol lock per developer.
                    </p>
                  </div>
                </div>

                <div className="profile-rule">
                  <span className="profile-rule-number">02</span>
                  <div>
                    <strong>30-second TTL</strong>
                    <p>
                      Temporary leases expire automatically.
                    </p>
                  </div>
                </div>

                <div className="profile-rule">
                  <span className="profile-rule-number">03</span>
                  <div>
                    <strong>Heartbeat renewal</strong>
                    <p>
                      Active editing extends the lease duration.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </aside>
        </div>

        {/* Footer */}
        <footer className="profile-footer">
          <div className="profile-footer-brand">
            <Layers size={15} />
            <span>DEVSYNC</span>
          </div>

          <span>Built for collaborative development.</span>

          <span>PROFILE & IDENTITY</span>
        </footer>
      </main>
    </div>
  );
}

export default ProfilePage;
