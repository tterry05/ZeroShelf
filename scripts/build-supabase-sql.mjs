import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "supabase", "sql");
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const outPath = outIndex >= 0 ? args[outIndex + 1] : null;

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".sql")) {
      files.push(full);
    }
  }
  return files;
}

const files = walk(root).sort((a, b) => a.localeCompare(b));
const chunks = files.map((file) => {
  const rel = path.relative(root, file).replace(/\\/g, "/");
  const content = fs.readFileSync(file, "utf8").trimEnd();
  return [`-- source: ${rel}`, content, ""].join("\n");
});

const output = chunks.join("\n");

if (outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, output, "utf8");
  console.log(`Wrote ${files.length} SQL files to ${outPath}`);
} else {
  process.stdout.write(output);
}
