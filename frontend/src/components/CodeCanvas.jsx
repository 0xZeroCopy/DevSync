
import React, { useState, useEffect, useRef } from "react";
import Editor from "@monaco-editor/react";
import {
  Lock,
  Unlock,
  Clock,
  Share2,
  FileCode2,
  Check,
  Copy,
  ShieldAlert,
  ChevronRight,
  Code2,
  Sparkles,
  Timer,
} from "lucide-react";
import "./CodeCanvas.css";

export function CodeCanvas({
  file,
  selectedSymbol,
  locks = [],
  currentUser,
  projectRole = "Editor",
  onOpenAcquire,
  onOpenHandover,
  onReleaseLock,
  onUpdateCode,
}) {
  const canEdit = projectRole === "Owner" || projectRole === "Editor";
  const [copied, setCopied] = useState(false);
  const [readOnlyWarning, setReadOnlyWarning] = useState(null);
  const [leaseSeconds, setLeaseSeconds] = useState(0);
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute("data-theme") || "dark"
  );

  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef([]);
  const warningTimerRef = useRef(null);
  const latestPropsRef = useRef({});

  const darkMode = theme === "dark";
  const [editorReady, setEditorReady] = useState(false);

  const activeLock = selectedSymbol
    ? locks.find((l) => l.symbolPath === selectedSymbol.symbolPath)
    : null;

  const isLockedByMe =
    !!activeLock && activeLock.ownerId === currentUser?.id;

  const isLockedByOther =
    !!activeLock && activeLock.ownerId !== currentUser?.id;

  latestPropsRef.current = {
    file,
    locks,
    currentUser,
    selectedSymbol,
  };

  // Synchronize with the application's global theme.
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(
        document.documentElement.getAttribute("data-theme") || "dark"
      );
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => observer.disconnect();
  }, []);

  // Configure Monaco themes.
  useEffect(() => {
    if (!monacoRef.current) return;

    const monaco = monacoRef.current;

    monaco.editor.defineTheme("devsync-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "84909D", fontStyle: "italic" },
        { token: "keyword", foreground: "D5A786" },
        { token: "string", foreground: "A6C49A" },
        { token: "number", foreground: "D9B477" },
        { token: "type", foreground: "D9B18F" },
        { token: "function", foreground: "D9C2A7" },
        { token: "identifier", foreground: "E5E0D8" },
      ],
      colors: {
        "editor.background": "#151E2B",
        "editor.foreground": "#E8E8E4",
        "editorLineNumber.foreground": "#667384",
        "editorLineNumber.activeForeground": "#C99A78",
        "editorGutter.background": "#151E2B",
        "editor.lineHighlightBackground": "#273344",
        "editor.selectionBackground": "#765B493D",
        "editor.inactiveSelectionBackground": "#765B4925",
        "editorCursor.foreground": "#C99A78",
        "editorIndentGuide.background1": "#344153",
        "editorIndentGuide.activeBackground1": "#A77D61",
        "editorWidget.background": "#202C3B",
        "editorWidget.border": "#394657",
        "editorSuggestWidget.background": "#202C3B",
        "editorSuggestWidget.border": "#394657",
        "editorSuggestWidget.selectedBackground": "#354354",
        "scrollbarSlider.background": "#7E8A9933",
        "scrollbarSlider.hoverBackground": "#A0AAB955",
        "scrollbarSlider.activeBackground": "#C99A7880",
        "minimap.background": "#151E2B",
      },
    });

    monaco.editor.defineTheme("devsync-light", {
      base: "vs",
      inherit: true,
      rules: [
        { token: "comment", foreground: "89847C", fontStyle: "italic" },
        { token: "keyword", foreground: "9D6849" },
        { token: "string", foreground: "63865A" },
        { token: "number", foreground: "AA7A3C" },
        { token: "type", foreground: "926C4E" },
        { token: "function", foreground: "875E42" },
      ],
      colors: {
        "editor.background": "#FFFDFA",
        "editor.foreground": "#292722",
        "editorLineNumber.foreground": "#AAA49B",
        "editorLineNumber.activeForeground": "#A87555",
        "editorGutter.background": "#FFFDFA",
        "editor.lineHighlightBackground": "#F4F0E9",
        "editor.selectionBackground": "#B98B6E35",
        "editor.inactiveSelectionBackground": "#B98B6E20",
        "editorCursor.foreground": "#A87555",
        "editorIndentGuide.background1": "#E9E2D8",
        "editorIndentGuide.activeBackground1": "#B98B6E",
        "editorWidget.background": "#FFFDFA",
        "editorWidget.border": "#E2DBD0",
        "editorSuggestWidget.background": "#FFFDFA",
        "editorSuggestWidget.border": "#E2DBD0",
        "editorSuggestWidget.selectedBackground": "#F0E3D8",
        "scrollbarSlider.background": "#A69C8D33",
        "scrollbarSlider.hoverBackground": "#A69C8D66",
        "minimap.background": "#FFFDFA",
      },
    });

    monaco.editor.setTheme(
      darkMode ? "devsync-dark" : "devsync-light"
    );
  }, [darkMode]);

  // Selected symbol lock countdown.
  useEffect(() => {
    if (!activeLock?.expiresAt) {
      setLeaseSeconds(0);
      return;
    }

    const update = () => {
      setLeaseSeconds(
        Math.max(
          0,
          Math.ceil((activeLock.expiresAt - Date.now()) / 1000)
        )
      );
    };

    update();

    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [activeLock]);

  // Keep Monaco lock decorations synchronized.
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;

    if (!editor || !monaco || !file) return;

    const decorations = [];

    (file.symbols || []).forEach((symbol) => {
      const lock = locks.find(
        (item) => item.symbolPath === symbol.symbolPath
      );

      const isSelected =
        selectedSymbol?.symbolPath === symbol.symbolPath;

      if (lock) {
        const mine = lock.ownerId === currentUser?.id;

        decorations.push({
          range: new monaco.Range(
            symbol.startLine,
            1,
            symbol.endLine,
            1
          ),
          options: {
            isWholeLine: true,
            className: mine
              ? "devsync-line-locked-mine"
              : "devsync-line-locked-peer",
            glyphMarginClassName: mine
              ? "monaco-glyph-lock-mine"
              : "monaco-glyph-lock-peer",
            glyphMarginHoverMessage: {
              value: `**Locked by ${lock.ownerName || "teammate"}**\n\nIntent: ${lock.intent || "Editing"}`,
            },
          },
        });
      } else if (isSelected) {
        decorations.push({
          range: new monaco.Range(
            symbol.startLine,
            1,
            symbol.endLine,
            1
          ),
          options: {
            isWholeLine: true,
            className: "devsync-line-selected",
          },
        });
      }
    });

    decorationsRef.current = editor.deltaDecorations(
      decorationsRef.current,
      decorations
    );
  }, [locks, selectedSymbol, file, currentUser]);

  // Jump to selected symbol.
  useEffect(() => {
    if (editorRef.current && selectedSymbol) {
      editorRef.current.revealLineInCenter(
        selectedSymbol.startLine
      );

      editorRef.current.setPosition({
        lineNumber: selectedSymbol.startLine,
        column: 1,
      });
    }
  }, [selectedSymbol]);

  // Protect peer-locked symbol ranges.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const disposable = editor.onKeyDown((e) => {
      const position = editor.getPosition();
      const latest = latestPropsRef.current;

      if (!position || !latest.file) return;

      const symbols = latest.file.symbols || [];

      const lockedSymbol = symbols.find((symbol) => {
        const lock = latest.locks.find(
          (item) => item.symbolPath === symbol.symbolPath
        );

        return (
          lock &&
          lock.ownerId !== latest.currentUser?.id &&
          position.lineNumber >= symbol.startLine &&
          position.lineNumber <= symbol.endLine
        );
      });

      if (!lockedSymbol) return;

      const navigationKeys = [
        "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
        "Home", "End", "PageUp", "PageDown", "Escape",
        "Shift", "Control", "Alt", "Tab",
      ];

      if (
        navigationKeys.includes(e.browserEvent.key) ||
        e.browserEvent.ctrlKey ||
        e.browserEvent.metaKey
      ) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const lock = latest.locks.find(
        (item) => item.symbolPath === lockedSymbol.symbolPath
      );

      setReadOnlyWarning(
        `This symbol is locked by ${lock?.ownerName || "a teammate"}. Request a handover to edit it.`
      );

      clearTimeout(warningTimerRef.current);

      warningTimerRef.current = setTimeout(() => {
        setReadOnlyWarning(null);
      }, 3500);
    });

    return () => disposable.dispose();
  }, [file, locks, currentUser]);

  useEffect(() => {
    return () => clearTimeout(warningTimerRef.current);
  }, []);

  const handleEditorDidMount = (editor, monaco) => {
  editorRef.current = editor;
  monacoRef.current = monaco;

  setEditorReady(true);
  editor.focus();
};

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file.code || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const languageName = (file?.language || "plaintext").toUpperCase();

  if (!file) {
    return (
      <div className="devsync-editor-empty">
        <div className="empty-editor-icon">
          <FileCode2 size={30} />
        </div>
        <h3>Select a file to start coding</h3>
        <p>
          Choose a file from your project explorer to open it in
          the DevSync workspace.
        </p>
        <span className="empty-editor-caption">
          YOUR COLLABORATIVE WORKSPACE
        </span>
      </div>
    );
  }

  return (
    <div className={`devsync-codecanvas ${darkMode ? "dark" : "light"}`}>

      {/* EDITOR TOOLBAR */}

      <div className="devsync-editor-toolbar">

        <div className="editor-toolbar-left">

          <div className="editor-file-icon">
            <FileCode2 size={17} />
          </div>

          <div className="editor-breadcrumb">
            <span className="breadcrumb-project">Project</span>
            <ChevronRight size={13} />
            <span className="breadcrumb-current">
              {file.filePath}
            </span>
          </div>

          <span className="editor-language-badge">
            <Code2 size={12} />
            {languageName}
          </span>

          {selectedSymbol && (
            <div className="editor-ast-badge">
              <Sparkles size={12} />
              <span>AST</span>
              <span className="ast-symbol-name">
                {selectedSymbol.name}
              </span>
            </div>
          )}
        </div>

        <div className="editor-toolbar-right">

          <span className="editor-save-indicator">
            <Check size={13} />
            Workspace
          </span>

          <button
            className={`devsync-toolbar-button copy-button ${copied ? "copied" : ""}`}
            onClick={handleCopy}
            title="Copy source code"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? "Copied" : "Copy Source"}</span>
          </button>

          {selectedSymbol && canEdit && (
            <>
              {isLockedByMe && (
                <button
                  className="devsync-toolbar-button release-button"
                  onClick={() =>
                    onReleaseLock?.(selectedSymbol.symbolPath)
                  }
                >
                  <Unlock size={14} />
                  <span>Release Lock</span>
                </button>
              )}

              {isLockedByOther && (
                <button
                  className="devsync-toolbar-button handover-button"
                  onClick={() =>
                    onOpenHandover?.(selectedSymbol, activeLock)
                  }
                >
                  <Share2 size={14} />
                  <span>Request Handover</span>
                </button>
              )}

              {!activeLock && (
                <button
                  className="devsync-toolbar-button acquire-button"
                  onClick={() =>
                    onOpenAcquire?.(file, selectedSymbol)
                  }
                >
                  <Lock size={14} />
                  <span>Acquire Lock</span>
                </button>
              )}
            </>
          )}

          {!canEdit && (
            <span className="editor-language-badge" title="Read-only Viewer access">
              Viewer (Read-Only)
            </span>
          )}
        </div>
      </div>

      {/* READ-ONLY WARNING */}

      {readOnlyWarning && (
        <div className="devsync-readonly-warning">
          <ShieldAlert size={16} />
          <span>{readOnlyWarning}</span>
        </div>
      )}

      {/* LOCK INFORMATION */}

      {selectedSymbol && activeLock && (
        <div
          className={`devsync-lock-banner ${
            isLockedByMe ? "mine" : "peer"
          }`}
        >
          <div className="lock-banner-main">

            <div className="lock-banner-icon">
              <Lock size={16} />
            </div>

            <div className="lock-banner-content">

              <div className="lock-banner-heading">
                {isLockedByMe
                  ? "You're editing this symbol"
                  : `Locked by ${activeLock.ownerName || "teammate"}`}
              </div>

              <div className="lock-banner-details">
                <span className="lock-symbol-path">
                  {selectedSymbol.symbolPath}
                </span>

                <span className="lock-intent">
                  {activeLock.intent || "No intent provided"}
                </span>
              </div>
            </div>
          </div>

          <div className="lock-banner-timer">

            <div className="lease-label">
              <Timer size={13} />
              LEASE TIME
            </div>

            <div className="lease-value">
              {leaseSeconds}s
            </div>

            <div className="lease-progress">
              <div
                className="lease-progress-fill"
                style={{
                  width: `${Math.min(100, (leaseSeconds / 30) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* MONACO EDITOR */}

      <div className="devsync-monaco-container">
        <Editor
          height="100%"
          language={file.language}
          value={file.code || ""}
          onChange={(value) => onUpdateCode?.(value || "")}
          theme={darkMode ? "devsync-dark" : "devsync-light"}
          onMount={handleEditorDidMount}
          options={{
            readOnly: !canEdit,
            fontFamily: '"JetBrains Mono", "Fira Code", monospace',
            fontSize: 14,
            lineHeight: 25,
            fontWeight: "400",
            minimap: {
              enabled: true,
              scale: 1,
              showSlider: "mouseover",
            },
            glyphMargin: true,
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            automaticLayout: true,
            tabSize: 4,
            renderWhitespace: "selection",
            padding: {
              top: 22,
              bottom: 24,
            },
            cursorBlinking: "smooth",
            cursorSmoothCaretAnimation: "on",
            bracketPairColorization: {
              enabled: true,
            },
            guides: {
              indentation: true,
              bracketPairs: true,
            },
            renderLineHighlight: "all",
            roundedSelection: true,
            folding: true,
            contextmenu: true,
            wordWrap: "off",
            scrollbar: {
              verticalScrollbarSize: 9,
              horizontalScrollbarSize: 9,
              verticalSliderSize: 9,
              horizontalSliderSize: 9,
            },
          }}
        />
      </div>

      {/* EDITOR STATUS BAR */}

      <div className="devsync-editor-statusbar">

        <div className="statusbar-left">
          <span className="statusbar-item">
            <Code2 size={12} />
            {languageName}
          </span>

          <span className="statusbar-separator" />

          <span className="statusbar-item">
            UTF-8
          </span>

          <span className="statusbar-separator" />

          <span className="statusbar-item">
            Spaces: 4
          </span>
        </div>

        <div className="statusbar-right">
          <span className="statusbar-item">
            <Sparkles size={12} />
            DevSync Editor
          </span>
          <span className="statusbar-accent">
            COLLABORATIVE IDE
          </span>
        </div>
      </div>

    </div>
  );
}

export default CodeCanvas;
