import { spawnSync } from "node:child_process";

function run(cmd, args) {
  return spawnSync(cmd, args, { encoding: "utf8", shell: true });
}

function print(s) {
  process.stderr.write(`${s}\n`);
}

const status = run("supabase", ["status"]);
if (status.status === 0) process.exit(0);

const combined = `${status.stdout ?? ""}\n${status.stderr ?? ""}`.trim();
const errorLine = status.error?.message ? `\n${status.error.message}` : "";

print("Supabase local stack is not reachable (Docker-backed).");
print("");
print("Fix:");
print("- Start Docker Desktop (or ensure the Docker engine is running).");
print("- Then re-run: `supabase start` (or `npm run test:integration:db`).");
print("");
print("Details:");
print(`${combined.length ? combined : "(no output)"}${errorLine}`.trimEnd());

process.exit(1);
