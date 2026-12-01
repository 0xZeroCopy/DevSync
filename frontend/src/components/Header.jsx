
import React, { useState, useEffect } from "react";
import "./Header.css";
import {
  Wifi,
  WifiOff,
  Lock,
  Key,
  User,
  ChevronDown,
  Clock,
  ShieldCheck,
  Layers,
  FolderGit2,
  LogOut,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";

export function Header({
  isConnected,
  currentUser,
  locks = [],
  onRefresh,
  onNavigateProfile,
  onNavigateDashboard,
  activeProject,
  onLogout,
  currentView = "workspace",
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(
    () => document.documentElement.dataset.theme === "dark"
  );

  const user = currentUser || {};
  const userId = user.id;
  const userName = user.name || "Developer";
  const myLock = locks.find((lock) => lock.ownerId === userId);

  const [timeLeft, setTimeLeft] = useState(0);

  // Read and follow the application-wide theme.
  useEffect(() => {
    const syncTheme = () => {
      setIsDarkMode(
        document.documentElement.dataset.theme === "dark"
      );
    };

    window.addEventListener("devsync-theme-change", syncTheme);
    syncTheme();

    return () => {
      window.removeEventListener("devsync-theme-change", syncTheme);
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = isDarkMode ? "light" : "dark";

    document.documentElement.dataset.theme = nextTheme;
    setIsDarkMode(nextTheme === "dark");

    window.dispatchEvent(new Event("devsync-theme-change"));
  };

  // Countdown for the current user's active lock.
  useEffect(() => {
    if (!myLock?.expiresAt) {
      setTimeLeft(0);
      return;
    }

    const updateCountdown = () => {
      setTimeLeft(
        Math.max(
          0,
          Math.ceil((myLock.expiresAt - Date.now()) / 1000)
        )
      );
    };

    updateCountdown();

    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [myLock]);

  const handleNavigate = (callback) => {
    callback?.();
    setDropdownOpen(false);
  };

  return (
    <header className="devsync-header">
      <div className="devsync-header-left">
        <button
          type="button"
          className="devsync-header-brand"
          onClick={() => handleNavigate(onNavigateDashboard)}
          title="DevSync Dashboard"
        >
          <span className="devsync-header-logo">
            <Layers size={20} />
          </span>

          <span className="devsync-header-brand-copy">
            <strong>DevSync</strong>
            <small>COLLABORATIVE IDE</small>
          </span>
        </button>

        <span className="devsync-header-divider" />

        {onNavigateDashboard && (
          <button
            type="button"
            className="devsync-header-project"
            onClick={() => handleNavigate(onNavigateDashboard)}
            title="Return to Projects Dashboard"
          >
            <FolderGit2 size={16} />
            <span>
              {activeProject?.name || "Dashboard"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          className={`devsync-connection ${
            isConnected ? "is-online" : "is-offline"
          }`}
          title="Click to refresh connection state"
        >
          {isConnected ? (
            <>
              <span className="devsync-status-dot" />
              <Wifi size={15} />
              <span>Connected</span>
            </>
          ) : (
            <>
              <WifiOff size={15} />
              <span>Reconnecting...</span>
            </>
          )}
        </button>
      </div>

      <div className="devsync-header-center">
        <div className="devsync-lock-count">
          <Lock size={16} />
          <span>Active locks</span>
          <strong>{locks.length}</strong>
        </div>

        {myLock ? (
          <div className="devsync-my-lock">
            <Key size={15} />
            <span
              className="devsync-lock-symbol"
              title={myLock.symbolPath}
            >
              {myLock.symbolPath?.split("::").pop() || "Active lock"}
            </span>
            <span className="devsync-lock-timer">
              <Clock size={13} />
              {timeLeft}s
            </span>
          </div>
        ) : (
          <div className="devsync-no-lock">
            <ShieldCheck size={16} />
            <span>No active locks held</span>
          </div>
        )}
      </div>

      <div className="devsync-header-right">
        <button
          type="button"
          className="devsync-theme-button"
          onClick={toggleTheme}
          title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
          aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <div className="devsync-user-menu">
          <button
            type="button"
            className={`devsync-user-trigger ${
              dropdownOpen ? "is-open" : ""
            }`}
            onClick={() => setDropdownOpen((open) => !open)}
            aria-expanded={dropdownOpen}
          >
            <span
              className="devsync-user-avatar"
              style={{
                backgroundColor: user.avatarColor || "#B98B6E",
              }}
            >
              {userName[0]?.toUpperCase() || "U"}
            </span>

            <span className="devsync-user-info">
              <strong>{userName}</strong>
              <small>{user.role || "Developer"}</small>
            </span>

            <ChevronDown
              size={16}
              className={dropdownOpen ? "chevron-rotated" : ""}
            />
          </button>

          {dropdownOpen && (
            <>
              <button
                type="button"
                className="devsync-dropdown-backdrop"
                aria-label="Close menu"
                onClick={() => setDropdownOpen(false)}
              />

              <div className="devsync-user-dropdown">
                <div className="devsync-dropdown-profile">
                  <span
                    className="devsync-dropdown-avatar"
                    style={{
                      backgroundColor: user.avatarColor || "#B98B6E",
                    }}
                  >
                    {userName[0]?.toUpperCase() || "U"}
                  </span>

                  <div>
                    <strong>{userName}</strong>
                    <small>
                      @{user.username || userName.toLowerCase().replace(/\s+/g, "")}
                    </small>
                  </div>
                </div>

                <div className="devsync-dropdown-divider" />

                {onNavigateDashboard && (
                  <button
                    type="button"
                    className="devsync-dropdown-item"
                    onClick={() => handleNavigate(onNavigateDashboard)}
                  >
                    <FolderGit2 size={17} />
                    Projects Dashboard
                  </button>
                )}

                <button
                  type="button"
                  className="devsync-dropdown-item"
                  onClick={() => handleNavigate(onNavigateProfile)}
                >
                  <User size={17} />
                  My Profile & Settings
                </button>

                <button
                  type="button"
                  className="devsync-dropdown-item"
                  onClick={toggleTheme}
                >
                  {isDarkMode ? <Sun size={17} /> : <Moon size={17} />}
                  {isDarkMode ? "Light Appearance" : "Dark Appearance"}
                </button>

                <div className="devsync-dropdown-divider" />

                <button
                  type="button"
                  className="devsync-dropdown-item logout-item"
                  onClick={() => handleNavigate(onLogout)}
                >
                  <LogOut size={17} />
                  Sign Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
