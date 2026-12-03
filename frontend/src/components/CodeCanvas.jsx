import React, { useState, useEffect, useRef } from "react";
import Editor from "@monaco-editor/react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import {
  Lock,
  Unlock,
  Clock,
  Share2,
  FileCode,
  CheckCircle,
  Copy,
  ShieldAlert,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";

// ─── Collab server (Yjs WS on a separate port) ───────────────────────────────
const COLLAB_WS = "ws://localhost:1234";

// Deterministic colour from a string (userId)
function colorFromId(id = "") {
  const palette = [
    "#6366F1", "#10B981", "#F59E0B", "#EF4444",
    "#8B5CF6", "#06B6D4", "#F97316", "#EC4899",
  ];
  const hash = id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return palette[Math.abs(hash) % palette.length];
}

// ─────────────────────────────────────────────────────────────────────────────
export function CodeCanvas({
  file,
  selectedSymbol,
  locks = [],
  currentUser,
  onOpenAcquire,
  onOpenHandover,
  onReleaseLock,
  onUpdateCode,
}) {
  const [copied, setCopied] = useState(false);
  const [readOnlyWarning, setReadOnlyWarning] = useState(null);
  const [leaseSeconds, setLeaseSeconds] = useState(0);
  const [collaborators, setCollaborators] = useState([]);
  const [collabConnected, setCollabConnected] = useState(false);

  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef([]);

  // Yjs refs
  const ydocRef = useRef(null);
  const providerRef = useRef(null);
  const yTextRef = useRef(null);
  // Guard against infinite echo between Yjs → Monaco → Yjs
  const suppressModelChange = useRef(false);

  // ─── Destroy previous collab session ──────────────────────────────────────
  const destroyCollab = () => {
    if (providerRef.current) {
      try { providerRef.current.destroy(); } catch {}
      providerRef.current = null;
    }
    if (ydocRef.current) {
      try { ydocRef.current.destroy(); } catch {}
      ydocRef.current = null;
    }
    yTextRef.current = null;
  };

  // ─── Boot (or re-boot) collab for a file ──────────────────────────────────
  const initCollab = (editor, monaco, filePath, initialCode) => {
    destroyCollab();

    const ydoc = new Y.Doc();
    const yText = ydoc.getText("monaco");

    const provider = new WebsocketProvider(
      COLLAB_WS,
      `devsync:${filePath}`,
      ydoc
    );

    // Awareness: broadcast our identity so peers can render our cursor colour
    const myColor =
      currentUser?.avatarColor || colorFromId(currentUser?.id || "");
    provider.awareness.setLocalStateField("user", {
      name: currentUser?.name || "Anonymous",
      color: myColor,
      userId: currentUser?.id,
    });

    // Connection badge
    provider.on("status", ({ status }) =>
      setCollabConnected(status === "connected")
    );

    // Peer list from awareness
    const refreshPeers = () => {
      const states = Array.from(provider.awareness.getStates().values());
      setCollaborators(
        states
          .filter((s) => s.user && s.user.userId !== currentUser?.id)
          .map((s) => s.user)
      );
    };
    provider.awareness.on("change", refreshPeers);

    // Once server syncs the doc, seed it with initial code if still empty
    provider.once("sync", (synced) => {
      if (synced && yText.length === 0 && initialCode) {
        ydoc.transact(() => yText.insert(0, initialCode));
      }
    });

    // ── Y.Text → Monaco model (remote changes) ──────────────────────────────
    yText.observe((event) => {
      if (!editorRef.current) return;
      const model = editorRef.current.getModel();
      if (!model) return;

      suppressModelChange.current = true;
      try {
        // Reconstruct full text and push as single edit operation
        const newText = yText.toString();
        if (model.getValue() !== newText) {
          model.setValue(newText);
        }
      } finally {
        suppressModelChange.current = false;
      }

      // Refresh gutter decorations after any text shift
      updateDecorations(editorRef.current, monaco, locks, selectedSymbol, file);
    });

    ydocRef.current = ydoc;
    providerRef.current = provider;
    yTextRef.current = yText;
  };

  // ─── Monaco model → Y.Text (local edits) ──────────────────────────────────
  const wireModelListener = (editor) => {
    editor.getModel()?.onDidChangeContent(() => {
      if (suppressModelChange.current) return;
      const yText = yTextRef.current;
      if (!yText) return;

      const newContent = editor.getValue();
      const oldContent = yText.toString();
      if (newContent === oldContent) return;

      // Simple replace: delete all, insert new (Yjs merges this cleanly)
      ydocRef.current?.transact(() => {
        yText.delete(0, yText.length);
        yText.insert(0, newContent);
      });

      // Propagate to App state for symbol re-parsing
      onUpdateCode?.(newContent);
    });
  };

  // ─── On unmount cleanup ───────────────────────────────────────────────────
  useEffect(() => () => destroyCollab(), []);

  // ─── Re-init collab when active file changes ──────────────────────────────
  useEffect(() => {
    if (editorRef.current && monacoRef.current && file?.filePath) {
      initCollab(editorRef.current, monacoRef.current, file.filePath, file.code);
      wireModelListener(editorRef.current);
    }
  }, [file?.filePath]);

  // ─── Early return moved below hooks to obey Rules of Hooks ───────────────
  const activeLock =
    file && selectedSymbol
      ? locks.find((l) => l.symbolPath === selectedSymbol.symbolPath)
      : null;
  const isLockedByMe = activeLock && activeLock.ownerId === currentUser.id;
  const isLockedByOther = activeLock && !isLockedByMe;

  // ─── Lease countdown ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!activeLock?.expiresAt) { setLeaseSeconds(0); return; }
    const tick = () =>
      setLeaseSeconds(
        Math.max(0, Math.ceil((activeLock.expiresAt - Date.now()) / 1000))
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [activeLock]);

  // ─── Monaco Decorations ────────────────────────────────────────────────────
  const updateDecorations = (editor, monaco, lockList, symSel, fileObj) => {
    if (!editor || !monaco || !fileObj) return;
    const decs = [];
    fileObj.symbols?.forEach((sym) => {
      const lock = lockList.find((l) => l.symbolPath === sym.symbolPath);
      const isSelected = symSel?.symbolPath === sym.symbolPath;
      if (lock) {
        const mine = lock.ownerId === currentUser.id;
        decs.push({
          range: new monaco.Range(sym.startLine, 1, sym.endLine, 1),
          options: {
            isWholeLine: true,
            className: mine ? "bg-emerald-950/20" : "bg-amber-950/20",
            glyphMarginClassName: mine
              ? "monaco-glyph-lock-mine"
              : "monaco-glyph-lock-peer",
            glyphMarginHoverMessage: {
              value: `**Locked by ${lock.ownerName}**\n\nIntent: "${lock.intent || "Editing"}"`,
            },
          },
        });
      }
      if (isSelected && !lock) {
        decs.push({
          range: new monaco.Range(sym.startLine, 1, sym.endLine, 1),
          options: {
            isWholeLine: true,
            className: "bg-indigo-950/30 border-l-2 border-indigo-500",
          },
        });
      }
    });
    decorationsRef.current = editor.deltaDecorations(
      decorationsRef.current,
      decs
    );
  };

  useEffect(() => {
    if (editorRef.current && monacoRef.current) {
      updateDecorations(editorRef.current, monacoRef.current, locks, selectedSymbol, file);
    }
  }, [locks, selectedSymbol, file]);

  // ─── Scroll to selected symbol ─────────────────────────────────────────────
  useEffect(() => {
    if (editorRef.current && selectedSymbol) {
      editorRef.current.revealLineInCenter(selectedSymbol.startLine);
      editorRef.current.setPosition({
        lineNumber: selectedSymbol.startLine,
        column: 1,
      });
    }
  }, [selectedSymbol]);

  // ─── Monaco onMount ────────────────────────────────────────────────────────
  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    monaco.editor.defineTheme("devsync-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "64748B", fontStyle: "italic" },
        { token: "keyword", foreground: "818CF8", fontStyle: "bold" },
        { token: "string", foreground: "34D399" },
        { token: "number", foreground: "F59E0B" },
        { token: "type", foreground: "38BDF8" },
      ],
      colors: {
        "editor.background": "#0F172A",
        "editor.foreground": "#F8FAFC",
        "editorLineNumber.foreground": "#475569",
        "editorLineNumber.activeForeground": "#818CF8",
        "editorGutter.background": "#0F172A",
        "editor.lineHighlightBackground": "#1E293B33",
        "editor.selectionBackground": "#334155",
        "editorCursor.foreground": "#22C55E",
      },
    });
    monaco.editor.setTheme("devsync-dark");

    // Guard locked symbol ranges against unauthorized keystrokes
    editor.onKeyDown((e) => {
      const pos = editor.getPosition();
      if (!pos) return;
      const blocked = file.symbols?.find((s) => {
        const l = locks.find((lk) => lk.symbolPath === s.symbolPath);
        return (
          l &&
          l.ownerId !== currentUser.id &&
          pos.lineNumber >= s.startLine &&
          pos.lineNumber <= s.endLine
        );
      });
      if (blocked) {
        const allowedCodes = [15, 16, 17, 18, 33, 34, 35, 36, 37, 38, 39, 40];
        if (!allowedCodes.includes(e.keyCode)) {
          e.preventDefault();
          e.stopPropagation();
          const lock = locks.find((l) => l.symbolPath === blocked.symbolPath);
          setReadOnlyWarning(
            `Symbol "${blocked.name}" is locked by ${lock?.ownerName || "a teammate"}. Request handover to edit.`
          );
          setTimeout(() => setReadOnlyWarning(null), 3500);
        }
      }
    });

    // Wire CRDT + model listener
    initCollab(editor, monaco, file.filePath, file.code);
    wireModelListener(editor);
    updateDecorations(editor, monaco, locks, selectedSymbol, file);
  };

  const handleCopy = () => {
    if (!file) return;
    const text = yTextRef.current?.toString() ?? file.code;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!file) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0F172A] text-slate-500 text-xs">
        Select a file from the explorer to preview source and lock states
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex-1 flex flex-col h-full bg-[#0F172A] overflow-hidden text-xs">
      {/* ── Toolbar ──────────────────────────────────────────────────────── */}
      <div className="h-10 bg-[#141E33] border-b border-[#334155] px-4 flex items-center justify-between select-none">
        {/* Left: file info */}
        <div className="flex items-center space-x-2">
          <FileCode className="h-4 w-4 text-indigo-400" />
          <span className="font-mono text-slate-200 font-semibold">
            {file.filePath}
          </span>
          <span className="text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-[#0F172A] border border-[#334155] uppercase font-mono">
            Monaco • {file.language}
          </span>
          {selectedSymbol && (
            <span className="text-slate-400 text-[11px] font-mono flex items-center space-x-1 pl-2 border-l border-[#334155]">
              <span>AST:</span>
              <span className="text-indigo-300 font-bold">
                {selectedSymbol.name}
              </span>
            </span>
          )}
        </div>

        {/* Right: live peers + CRDT pill + copy + lock controls */}
        <div className="flex items-center space-x-3">
          {/* Live collaborator avatars from awareness */}
          {collaborators.length > 0 && (
            <div className="flex items-center space-x-1.5 pl-2 border-l border-[#334155]">
              <Users className="h-3 w-3 text-slate-400" />
              <div className="flex -space-x-1">
                {collaborators.slice(0, 5).map((peer, i) => (
                  <div
                    key={peer.userId || i}
                    title={peer.name}
                    className="w-5 h-5 rounded-full border-2 border-[#0F172A] flex items-center justify-center text-[9px] font-bold text-white"
                    style={{
                      backgroundColor:
                        peer.color || colorFromId(peer.userId || String(i)),
                    }}
                  >
                    {(peer.name || "?")[0].toUpperCase()}
                  </div>
                ))}
                {collaborators.length > 5 && (
                  <div className="w-5 h-5 rounded-full border-2 border-[#0F172A] bg-slate-600 flex items-center justify-center text-[9px] font-bold text-white">
                    +{collaborators.length - 5}
                  </div>
                )}
              </div>
              <span className="text-[10px] text-slate-500">
                {collaborators.length} live
              </span>
            </div>
          )}

          {/* CRDT sync status pill */}
          <div
            className={`flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-mono border ${
              collabConnected
                ? "bg-emerald-950/60 border-emerald-500/50 text-emerald-300"
                : "bg-slate-900/60 border-slate-600/50 text-slate-500"
            }`}
          >
            {collabConnected ? (
              <Wifi className="h-2.5 w-2.5" />
            ) : (
              <WifiOff className="h-2.5 w-2.5" />
            )}
            <span>{collabConnected ? "CRDT sync" : "offline"}</span>
          </div>

          {/* Copy source */}
          <button
            onClick={handleCopy}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-[#1E293B] hover:bg-[#334155] text-slate-300 border border-[#334155] transition-colors cursor-pointer text-[11px]"
          >
            {copied ? (
              <CheckCircle className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            <span>{copied ? "Copied" : "Copy Source"}</span>
          </button>

          {/* Lock controls */}
          {selectedSymbol && (
            <>
              {isLockedByMe && (
                <button
                  onClick={() => onReleaseLock(selectedSymbol.symbolPath)}
                  className="flex items-center space-x-1.5 px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-medium shadow-xs transition-colors cursor-pointer"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  <span>Release Lock</span>
                </button>
              )}
              {isLockedByOther && (
                <button
                  onClick={() => onOpenHandover(selectedSymbol, activeLock)}
                  className="flex items-center space-x-1.5 px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-medium shadow-xs transition-colors cursor-pointer animate-pulse"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Request Handover</span>
                </button>
              )}
              {!activeLock && (
                <button
                  onClick={() => onOpenAcquire(file, selectedSymbol)}
                  className="flex items-center space-x-1.5 px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-xs transition-colors cursor-pointer"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Acquire Lock</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Read-Only Protection Toast */}
      {readOnlyWarning && (
        <div className="bg-rose-950/90 border-b border-rose-500 px-4 py-2 flex items-center space-x-2 text-rose-200 text-xs animate-in slide-in-from-top-1">
          <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
          <span className="font-semibold">{readOnlyWarning}</span>
        </div>
      )}

      {/* Floating Intent Banner */}
      {selectedSymbol && activeLock && (
        <div
          className={`px-4 py-2 border-b select-none flex items-center justify-between transition-colors ${
            isLockedByMe
              ? "bg-emerald-950/70 border-emerald-500/50 text-emerald-200"
              : "bg-amber-950/70 border-amber-500/50 text-amber-200"
          }`}
        >
          <div className="flex items-center space-x-3">
            <div
              className={`p-1.5 rounded-full ${
                isLockedByMe
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-amber-500 text-slate-950"
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
            </div>
            <div>
              <div className="font-semibold text-xs flex items-center space-x-2">
                <span>
                  {isLockedByMe
                    ? "You hold this symbol lock"
                    : `Locked by ${activeLock.ownerName}`}
                </span>
                <span className="text-[10px] px-1.5 rounded bg-black/40 border border-white/10 font-mono">
                  {selectedSymbol.symbolPath}
                </span>
              </div>
              <div className="text-[11px] text-slate-200 mt-0.5">
                <span className="font-medium text-slate-400">
                  Declared Intent:
                </span>{" "}
                <span className="italic font-sans">
                  "{activeLock.intent || "No intent provided"}"
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <div className="text-right">
              <div className="text-[10px] text-slate-400 uppercase font-mono">
                Lease TTL
              </div>
              <div className="font-mono font-bold text-xs flex items-center space-x-1 justify-end">
                <Clock className="h-3 w-3" />
                <span>{leaseSeconds}s remaining</span>
              </div>
            </div>
            <div className="w-16 h-2 bg-black/50 rounded-full overflow-hidden border border-white/20">
              <div
                className={`h-full transition-all duration-1000 ${
                  isLockedByMe ? "bg-emerald-400" : "bg-amber-400"
                }`}
                style={{
                  width: `${Math.min(100, (leaseSeconds / 30) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Monaco Editor */}
      <div className="flex-1 relative overflow-hidden">
        <Editor
          key={file.filePath}
          height="100%"
          language={file.language}
          defaultValue={file.code}
          theme="devsync-dark"
          options={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 13,
            lineHeight: 22,
            minimap: { enabled: true },
            glyphMargin: true,
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            automaticLayout: true,
            tabSize: 4,
            renderWhitespace: "selection",
          }}
          onMount={handleEditorDidMount}
        />
      </div>
    </div>
  );
}
