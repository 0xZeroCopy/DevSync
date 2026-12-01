function extractSymbolsFromFile(filePath, code = "", language = "javascript") {
  const lines = String(code || "").split("\n");
  const symbols = [];
  const lang = String(language || "").toLowerCase();

  let funcRegex;
  if (lang.includes("python")) {
    funcRegex = /^\s*(def|class)\s+([a-zA-Z0-9_]+)/;
  } else if (lang.includes("typescript") || lang.includes("javascript")) {
    funcRegex =
      /(?:function\s+([a-zA-Z0-9_]+)|const\s+([a-zA-Z0-9_]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|class\s+([a-zA-Z0-9_]+))/;
  } else if (lang.includes("go") || lang.includes("rust")) {
    funcRegex = /(?:func|fn)\s+([a-zA-Z0-9_]+)/;
  } else {
    funcRegex = /(?:function|def|class|fn|func)\s+([a-zA-Z0-9_]+)/;
  }

  lines.forEach((lineText, idx) => {
    const match = lineText.match(funcRegex);
    if (match) {
      const name = match[1] || match[2] || match[3] || match[0].split(/\s+/)[1];
      if (name && name !== "function" && name !== "class" && name !== "def") {
        const startLine = idx + 1;
        const endLine = Math.min(lines.length, startLine + 18);
        symbols.push({
          symbolPath: `${filePath}::${name}`,
          name,
          kind: lineText.includes("class") ? "class" : "function",
          startLine,
          endLine,
          startOffset: 0,
          endOffset: Math.max(20, lineText.length),
          description: `Symbol ${name} in ${filePath}`,
          callers: [],
          callees: [],
        });
      }
    }
  });

  if (symbols.length === 0) {
    const baseName = filePath.split("/").pop() || "main";
    symbols.push({
      symbolPath: `${filePath}::${baseName}`,
      name: baseName,
      kind: filePath.endsWith(".md")
        ? "document"
        : filePath.endsWith(".json")
          ? "config"
          : "module",
      startLine: 1,
      endLine: Math.max(1, lines.length),
      startOffset: 0,
      endOffset: Math.max(1, String(code || "").length),
      description: `Top-level symbol for ${filePath}`,
      callers: [],
      callees: [],
    });
  }

  return symbols;
}

function inferLanguageFromPath(filePath) {
  const ext = String(filePath || "").split(".").pop().toLowerCase();
  if (ext === "py") return "python";
  if (ext === "ts" || ext === "tsx") return "typescript";
  if (ext === "json") return "json";
  if (ext === "md") return "markdown";
  if (ext === "rs") return "rust";
  if (ext === "go") return "go";
  return "javascript";
}

function getStarterFilesForProject(project) {
  const name = project?.name || "DevSync Project";
  const description = project?.description || "Collaborative DevSync repository";
  const lang = String(project?.language || "JavaScript").toLowerCase();

  if (lang.includes("python")) {
    const mainCode = `"""
${name} - ${description}
"""

def main():
    """Application entrypoint."""
    print("Initializing ${name}...")
    result = process_data({"status": "ready"})
    return result

def process_data(payload: dict) -> dict:
    """Core processing logic."""
    payload["timestamp"] = 1700000000
    payload["processed"] = True
    return payload

if __name__ == "__main__":
    main()
`;
    const readmeCode = `# ${name}\n\n${description}\n\n## Getting Started\n\`\`\`bash\npython3 src/main.py\n\`\`\`\n`;
    return [
      {
        filePath: "src/main.py",
        language: "python",
        runCommand: "python3 src/main.py",
        code: mainCode,
        symbols: extractSymbolsFromFile("src/main.py", mainCode, "python"),
      },
      {
        filePath: "README.md",
        language: "markdown",
        code: readmeCode,
        symbols: extractSymbolsFromFile("README.md", readmeCode, "markdown"),
      },
    ];
  }

  if (lang.includes("typescript") || lang.includes("node") || lang.includes("react")) {
    const indexCode = `/**
 * ${name}
 * ${description}
 */

export function main() {
  console.log("Starting ${name} service...");
  const config = loadConfiguration();
  return { status: "running", config };
}

export function loadConfiguration() {
  return {
    environment: "development",
    workers: 4,
    enableTelemetry: true
  };
}
`;
    const readmeCode = `# ${name}\n\n${description}\n`;
    return [
      {
        filePath: "src/index.ts",
        language: "typescript",
        runCommand: "ts-node src/index.ts",
        code: indexCode,
        symbols: extractSymbolsFromFile("src/index.ts", indexCode, "typescript"),
      },
      {
        filePath: "README.md",
        language: "markdown",
        code: readmeCode,
        symbols: extractSymbolsFromFile("README.md", readmeCode, "markdown"),
      },
    ];
  }

  if (lang.includes("rust")) {
    const rustCode = `// ${name} - Systems Service

fn main() {
    println!("Running ${name} engine...");
    let result = compute_pipeline(42);
    println!("Pipeline output: {}", result);
}

fn compute_pipeline(input: i32) -> i32 {
    input * 2 + 10
}
`;
    const readmeCode = `# ${name}\n\n${description}\n`;
    return [
      {
        filePath: "src/main.rs",
        language: "rust",
        code: rustCode,
        symbols: extractSymbolsFromFile("src/main.rs", rustCode, "rust"),
      },
      {
        filePath: "README.md",
        language: "markdown",
        code: readmeCode,
        symbols: extractSymbolsFromFile("README.md", readmeCode, "markdown"),
      },
    ];
  }

  const defaultJs = `/**
 * ${name}
 */

function main() {
  console.log("Initializing ${name}...");
  const status = startService();
  return status;
}

function startService() {
  return {
    service: "${name}",
    online: true,
    uptime: 0
  };
}

module.exports = { main, startService };
`;
  const readmeCode = `# ${name}\n\n${description}\n`;
  return [
    {
      filePath: "src/index.js",
      language: "javascript",
      runCommand: "node src/index.js",
      code: defaultJs,
      symbols: extractSymbolsFromFile("src/index.js", defaultJs, "javascript"),
    },
    {
      filePath: "README.md",
      language: "markdown",
      code: readmeCode,
      symbols: extractSymbolsFromFile("README.md", readmeCode, "markdown"),
    },
  ];
}

module.exports = {
  extractSymbolsFromFile,
  inferLanguageFromPath,
  getStarterFilesForProject,
};
