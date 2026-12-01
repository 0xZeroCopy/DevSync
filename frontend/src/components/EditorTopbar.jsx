import React, { useEffect, useState } from "react";
import {
  Layers,
  LayoutDashboard,
  Code2,
  Sun,
  Moon,
  LogOut,
} from "lucide-react";
import "./EditorTopbar.css";

function getInitialTheme() {
  const savedTheme = localStorage.getItem("devsync-theme");

  if (savedTheme) return savedTheme;

  return document.documentElement.getAttribute("data-theme") || "dark";
}

function EditorTopbar({
  onDashboard,
  onSignOut,
  connected = true,
}) {
  const [theme, setTheme] = useState(getInitialTheme);

  const darkMode = theme === "dark";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("devsync-theme", theme);
  }, [theme]);

  // Keep the theme synchronized if another component changes it.
  useEffect(() => {
    const syncTheme = () => {
      const updatedTheme =
        localStorage.getItem("devsync-theme") || "dark";

      setTheme(updatedTheme);
    };

    window.addEventListener("storage", syncTheme);

    return () => window.removeEventListener("storage", syncTheme);
  }, []);

  const toggleTheme = () => {
    setTheme((previous) =>
      previous === "dark" ? "light" : "dark"
    );
  };

  return (
    <header className="editor-topbar">
      <div className="topbar-left">
        <div className="topbar-brand">
          <div className="brand-symbol">
            <Layers size={21} strokeWidth={2.2} />
          </div>

          <div className="brand-copy">
            <span className="brand-name">DevSync</span>
            <span className="brand-caption">DEVELOPER WORKSPACE</span>
          </div>
        </div>

        <div className="topbar-divider" />

        <nav className="topbar-navigation">
          <button
            type="button"
            className="nav-link dashboard-link"
            onClick={onDashboard}
          >
            <LayoutDashboard size={17} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            className="nav-link active-nav"
            aria-current="page"
          >
            <Code2 size={17} />
            <span>Code Editor</span>
          </button>
        </nav>
      </div>

      <div className="topbar-right">
        <div
          className={`connection-status ${
            connected ? "online" : "offline"
          }`}
          title={
            connected
              ? "Realtime connection active"
              : "Realtime connection unavailable"
          }
        >
          <span className="connection-dot" />
          <span>{connected ? "Connected" : "Offline"}</span>
        </div>

        <div className="topbar-action-divider" />

        <button
          type="button"
          className="icon-button theme-toggle"
          onClick={toggleTheme}
          aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
          title={`Switch to ${darkMode ? "light" : "dark"} mode`}
        >
          {darkMode ? (
            <Sun size={19} strokeWidth={1.9} />
          ) : (
            <Moon size={19} strokeWidth={1.9} />
          )}
        </button>

        <button
          type="button"
          className="icon-button signout-button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut size={18} strokeWidth={1.9} />
        </button>
      </div>
    </header>
  );
}

export default EditorTopbar;