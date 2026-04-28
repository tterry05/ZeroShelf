import { drainEmbeddingQueue } from "./_shared/embedding-queue.mjs";
import { parseCliArgs, requireEnv } from "./_shared/env.mjs";

const FLAGS = parseCliArgs(process.argv.slice(2));
const SUPABASE_URL = requireEnv("SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const functionsBaseUrl = `${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1`;

const MAX_RUNS = Math.max(1, Number(FLAGS["max-runs"] ?? 120));
const MAX_JOBS_PER_RUN = Math.max(1, Number(FLAGS["max-jobs-per-run"] ?? 12));
const SLEEP_MS = Math.max(0, Number(FLAGS["sleep-ms"] ?? 400));

function log(message) {
  console.log(`[embedding-queue] ${message}`);
}

async function callInternalFunction(name, body) {
  const response = await fetch(`${functionsBaseUrl}/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(`${name} failed: ${response.status} ${await response.text()}`);
  }

  return response.json();
}

async function main() {
  const summary = await drainEmbeddingQueue({
    callInternalFunction,
    log,
    maxRuns: MAX_RUNS,
    maxJobsPerRun: MAX_JOBS_PER_RUN,
    sleepMs: SLEEP_MS
  });

  const finalQueue = summary.lastResult?.queue;
  log(
    `Finished queue drain. runs=${summary.runCount}, processed=${summary.totalProcessed}, failed=${summary.totalFailed}, queued=${finalQueue?.queued_count ?? "?"}, rate_limited=${Boolean(summary.lastResult?.rateLimited)}`
  );
}

await main();
