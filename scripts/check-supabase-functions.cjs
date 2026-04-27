const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const root = path.join(__dirname, "..", "supabase", "functions");
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }

    if (entry.isFile() && full.endsWith(".ts")) {
      files.push(full);
    }
  }
}

function formatDiagnostic(diagnostic) {
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  if (diagnostic.file && typeof diagnostic.start === "number") {
    const position = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    return `${diagnostic.file.fileName}:${position.line + 1}:${position.character + 1} TS${diagnostic.code} ${message}`;
  }

  return `TS${diagnostic.code} ${message}`;
}

walk(root);

let hasErrors = false;

for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  const result = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      allowImportingTsExtensions: true
    },
    fileName: file,
    reportDiagnostics: true
  });

  const diagnostics = result.diagnostics ?? [];
  if (diagnostics.length === 0) {
    continue;
  }

  hasErrors = true;
  for (const diagnostic of diagnostics) {
    console.error(formatDiagnostic(diagnostic));
  }
}

if (hasErrors) {
  process.exit(1);
}

console.log(`Supabase Edge Function syntax OK for ${files.length} files.`);
