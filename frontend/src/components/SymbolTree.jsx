
import React, { useState } from "react";
import {
  FolderTree,
  FileCode2,
  ChevronRight,
  ChevronDown,
  Lock,
  Unlock,
  Code2,
  FilePlus2,
  FolderPlus,
  Trash2,
  GitBranch,
  Check,
  X,
  FileText,
} from "lucide-react";

import "./SymbolTree.css";

export function SymbolTree({
  files = [],
  locks = [],
  selectedFile,
  selectedSymbol,
  onSelectFile,
  onSelectSymbol,
  onCreateFile,
  onCreateFolder,
  onDeleteFile,
  activeProject,
  currentUser,
  projectRole = "Editor",
}) {
  const canEdit = projectRole === "Owner" || projectRole === "Editor";
  const [openFolders, setOpenFolders] = useState({});
  const [isCreatingFile, setIsCreatingFile] = useState(false);
  const [newFilePath, setNewFilePath] = useState("");
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  const toggleFolder = (folder) => {
    setOpenFolders((prev) => ({
      ...prev,
      [folder]: prev[folder] === undefined ? false : !prev[folder],
    }));
  };

  const handleCreateFileSubmit = (e) => {
    e.preventDefault();

    const trimmed = newFilePath.trim().replace(/^\/+/, "");

    if (!trimmed) return;

    onCreateFile?.(trimmed);
    setNewFilePath("");
    setIsCreatingFile(false);
  };

  const handleCreateFolderSubmit = (e) => {
    e.preventDefault();

    const trimmed = newFolderName.trim().replace(/^\/+|\/+$/g, "");

    if (!trimmed) return;

    onCreateFolder?.(trimmed);
    setNewFolderName("");
    setIsCreatingFolder(false);
  };

  const groupedFiles = files.reduce((acc, file) => {
    const parts = file.filePath.split("/");

    if (parts.length > 1) {
      const folder = parts[0];

      if (!acc[folder]) acc[folder] = [];

      acc[folder].push(file);
    } else {
      if (!acc["_root"]) acc["_root"] = [];

      acc["_root"].push(file);
    }

    return acc;
  }, {});

  const totalSymbols = files.reduce(
    (acc, file) => acc + (file.symbols?.length || 0),
    0
  );

  const renderFileItem = (file) => {
    const isFileActive =
      selectedFile?.filePath === file.filePath;

    return (
      <div key={file.filePath} className="st-file-group">

        <div
          className={`st-file-row ${
            isFileActive ? "st-file-active" : ""
          }`}
          onClick={() => onSelectFile?.(file)}
          title={file.filePath}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectFile?.(file);
            }
          }}
        >
          {file.filePath.endsWith(".md") ? (
            <FileText className="st-file-icon st-markdown-icon" />
          ) : (
            <FileCode2
              className={`st-file-icon ${
                isFileActive ? "st-active-icon" : ""
              }`}
            />
          )}

          <span className="st-file-name">
            {file.filePath.split("/").pop()}
          </span>

          <div className="st-file-actions">
            <span className="st-symbol-count">
              {file.symbols?.length || 0}
            </span>

            {canEdit && onDeleteFile && files.length > 1 && (
              <button
                type="button"
                className="st-delete-button"
                title="Delete file"
                onClick={(e) => {
                  e.stopPropagation();

                  if (
                    window.confirm(
                      `Delete "${file.filePath}"?`
                    )
                  ) {
                    onDeleteFile(file.filePath);
                  }
                }}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </div>

        {file.symbols?.length > 0 && (
          <div className="st-symbol-list">
            {file.symbols.map((symbol) => {
              const isSymbolActive =
                selectedSymbol?.symbolPath === symbol.symbolPath;

              const activeLock = locks.find(
                (lock) => lock.symbolPath === symbol.symbolPath
              );

              const isLockedByMe =
                activeLock &&
                activeLock.ownerId === currentUser?.id;

              const isLockedByOther =
                activeLock && !isLockedByMe;

              return (
                <div
                  key={symbol.symbolPath}
                  className={`st-symbol-row ${
                    isSymbolActive ? "st-symbol-active" : ""
                  }`}
                  onClick={() =>
                    onSelectSymbol?.(file, symbol)
                  }
                  title={symbol.symbolPath}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectSymbol?.(file, symbol);
                    }
                  }}
                >
                  <div className="st-symbol-name">
                    <Code2 size={13} />
                    <span>{symbol.name}</span>
                  </div>

                  <div className="st-symbol-status">

                    {isLockedByMe && (
                      <span className="st-lock-badge st-lock-mine">
                        <Lock size={10} />
                        You
                      </span>
                    )}

                    {isLockedByOther && (
                      <span
                        className="st-lock-badge st-lock-peer"
                        title={`Locked by ${activeLock.ownerName}: ${
                          activeLock.intent || "No intent"
                        }`}
                      >
                        <Lock size={10} />
                        <span>
                          {activeLock.ownerName}
                        </span>
                      </span>
                    )}

                    {!activeLock && (
                      <span className="st-lock-badge st-lock-free">
                        <Unlock size={10} />
                        Free
                      </span>
                    )}

                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="symbol-tree">

      {/* Repository header */}
      <div className="st-repository-header">

        <div className="st-repository-top">
          <div className="st-repository-name">
            <span className="st-repository-indicator" />

            <span>
              {activeProject?.name || "Workspace Repository"}
            </span>
          </div>

          <span className="st-file-count">
            {files.length} files
          </span>
        </div>

        <div className="st-repository-bottom">

          <div className="st-branch-info">
            <GitBranch size={14} />
            <span>
              {activeProject?.defaultBranch || "main"}
            </span>
          </div>

          {canEdit ? (
            <div className="st-create-actions">

              <button
                type="button"
                className="st-create-button"
                title="Create new file"
                onClick={() => {
                  setIsCreatingFile(true);
                  setIsCreatingFolder(false);
                }}
              >
                <FilePlus2 size={16} />
              </button>

              <button
                type="button"
                className="st-create-button"
                title="Create new folder"
                onClick={() => {
                  setIsCreatingFolder(true);
                  setIsCreatingFile(false);
                }}
              >
                <FolderPlus size={16} />
              </button>

            </div>
          ) : (
            <span className="st-file-count" title="Read-only Viewer access">
              Viewer
            </span>
          )}
        </div>
      </div>

      {/* Create file */}
      {isCreatingFile && (
        <form
          className="st-create-panel"
          onSubmit={handleCreateFileSubmit}
        >
          <div className="st-create-heading">
            <span>NEW FILE</span>

            <button
              type="button"
              onClick={() => setIsCreatingFile(false)}
              className="st-close-button"
            >
              <X size={15} />
            </button>
          </div>

          <div className="st-create-input-row">
            <input
              type="text"
              value={newFilePath}
              onChange={(e) => setNewFilePath(e.target.value)}
              placeholder="src/service.py"
              autoFocus
            />

            <button type="submit" className="st-submit-button">
              <Check size={15} />
            </button>
          </div>

          <p className="st-create-hint">
            Enter a file name or relative path.
          </p>
        </form>
      )}

      {/* Create folder */}
      {isCreatingFolder && (
        <form
          className="st-create-panel"
          onSubmit={handleCreateFolderSubmit}
        >
          <div className="st-create-heading">
            <span>NEW FOLDER</span>

            <button
              type="button"
              onClick={() => setIsCreatingFolder(false)}
              className="st-close-button"
            >
              <X size={15} />
            </button>
          </div>

          <div className="st-create-input-row">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="components"
              autoFocus
            />

            <button type="submit" className="st-submit-button">
              <Check size={15} />
            </button>
          </div>

          <p className="st-create-hint">
            Enter the name of your new folder.
          </p>
        </form>
      )}

      {/* Explorer */}
      <div className="st-explorer">

        <div className="st-explorer-heading">
          <span>EXPLORER</span>
          <span>{files.length} ITEMS</span>
        </div>

        {files.length === 0 ? (
          <div className="st-empty-state">
            <FolderTree size={32} />

            <p>No files in this repository yet.</p>

            <button
              type="button"
              onClick={() => setIsCreatingFile(true)}
            >
              <FilePlus2 size={14} />
              Create first file
            </button>
          </div>
        ) : (
          <div className="st-file-list">

            {Object.entries(groupedFiles).map(
              ([folderName, folderFiles]) => {

                if (folderName === "_root") {
                  return folderFiles.map(renderFileItem);
                }

                const isOpen =
                  openFolders[folderName] !== false;

                return (
                  <div
                    key={folderName}
                    className="st-folder-group"
                  >

                    <button
                      type="button"
                      className="st-folder-row"
                      onClick={() => toggleFolder(folderName)}
                    >
                      {isOpen ? (
                        <ChevronDown size={15} />
                      ) : (
                        <ChevronRight size={15} />
                      )}

                      <FolderTree size={16} />

                      <span>{folderName}</span>

                      <span className="st-folder-count">
                        {folderFiles.length}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="st-folder-contents">
                        {folderFiles.map(renderFileItem)}
                      </div>
                    )}

                  </div>
                );
              }
            )}

          </div>
        )}
      </div>

      {/* Lock status */}
      <div className="st-lock-legend">

        <div className="st-legend-heading">
          <span>COLLABORATION STATUS</span>

          <span className="st-total-symbols">
            {totalSymbols} SYMBOLS
          </span>
        </div>

        <div className="st-legend-item">
          <span className="st-legend-dot st-dot-mine" />
          <span>Locked by you</span>
        </div>

        <div className="st-legend-item">
          <span className="st-legend-dot st-dot-peer" />
          <span>Locked by teammate</span>
        </div>

        <div className="st-legend-item">
          <span className="st-legend-dot st-dot-free" />
          <span>Available for editing</span>
        </div>

      </div>

    </aside>
  );
}

export default SymbolTree;
