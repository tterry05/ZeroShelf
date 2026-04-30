import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

async function readConfig(configPath) {
  const raw = await readFile(configPath, "utf8");
  return JSON.parse(raw);
}

function runCommand(args, options = {}) {
  return new Promise((resolve, reject) => {
    const isWindows = process.platform === "win32";
    const child = isWindows
      ? spawn(
          "cmd.exe",
          ["/d", "/s", "/c", args.map((part) => quoteWindowsArg(part)).join(" ")],
          { stdio: "inherit", ...options }
        )
      : spawn(args[0], args.slice(1), { stdio: "inherit", shell: false, ...options });

    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Command failed: ${args.join(" ")} (exit ${code})`));
    });
  });
}

function quoteWindowsArg(value) {
  const text = String(value);
  if (!/[ \t"]/g.test(text)) {
    return text;
  }
  return `"${text.replaceAll('"', '\\"')}"`;
}

function buildScrapeArgs(source, defaults) {
  const limit = Number(source.limit ?? defaults.limit ?? 200);
  const concurrency = Number(source.concurrency ?? defaults.concurrency ?? 3);
  const skipAi = Boolean(source.skip_ai ?? defaults.skip_ai ?? false);
  const dryRun = Boolean(source.dry_run ?? defaults.dry_run ?? false);

  const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
  const args = [
    npmBin,
    "run",
    "import:scrape",
    "--",
    "--source-name",
    cleanText(source.name),
    "--source-key",
    cleanText(source.key),
    "--limit",
    String(limit),
    "--concurrency",
    String(concurrency)
  ];

  if (source.mode === "sitemap") {
    args.push("--sitemap", cleanText(source.sitemap));
  } else if (source.mode === "wp") {
    args.push("--wp-base", cleanText(source.wp_base));
    if (source.wp_route) args.push("--wp-route", cleanText(source.wp_route));
    if (source.wp_pages) args.push("--wp-pages", String(source.wp_pages));
  } else {
    throw new Error(`Unknown source mode: ${source.mode}`);
  }

  if (skipAi) args.push("--skip-ai");
  if (dryRun) args.push("--dry-run");
  if (source.user_agent) args.push("--user-agent", cleanText(source.user_agent));

  return args;
}

async function main() {
  const configPath = path.join(__dirname, "scrape-sources.config.json");
  const config = await readConfig(configPath);
  const defaults = config.defaults ?? {};
  const sources = Array.isArray(config.sources) ? config.sources : [];

  if (sources.length === 0) {
    throw new Error("No sources configured in scripts/scrape-sources.config.json");
  }

  console.log(`[scrape:sources] running ${sources.length} sources from ${configPath}`);
  const failures = [];
  for (const source of sources) {
    console.log(`\n[scrape:sources] source=${source.name} key=${source.key} mode=${source.mode}`);
    const args = buildScrapeArgs(source, defaults);
    try {
      await runCommand(args, { cwd: path.join(__dirname, "..") });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ source: source.name, message });
      console.log(`[scrape:sources] failed source=${source.name} err=${message}`);
    }
  }

  if (failures.length > 0) {
    console.log(`\n[scrape:sources] completed with ${failures.length} failure(s)`);
    process.exitCode = 1;
  }
}

await main();
