export function normalizeQueueWorkerResult(result) {
  return {
    failedCount: Number(result?.failedCount ?? 0),
    processedCount: Number(result?.processedCount ?? 0),
    queue: result?.queue ?? null,
    rateLimited: Boolean(result?.rateLimited),
    rateLimitReason: result?.rateLimitReason ?? null,
    workerId: result?.workerId ?? null
  };
}

export async function drainEmbeddingQueue({
  callInternalFunction,
  log,
  maxRuns = 120,
  maxJobsPerRun = 12,
  sleepMs = 400
}) {
  let runCount = 0;
  let totalProcessed = 0;
  let totalFailed = 0;
  let lastResult = null;

  while (runCount < maxRuns) {
    runCount += 1;
    const rawResult = await callInternalFunction("process-embedding-queue", {
      max_jobs: maxJobsPerRun
    });
    const result = normalizeQueueWorkerResult(rawResult);
    lastResult = result;
    totalProcessed += result.processedCount;
    totalFailed += result.failedCount;

    log(
      `Embedding queue run ${runCount}: processed=${result.processedCount}, failed=${result.failedCount}, queued=${result.queue?.queued_count ?? "?"}, rate_limited=${result.rateLimited}`
    );

    if (result.rateLimited || result.processedCount === 0 || (result.queue?.queued_count ?? 0) === 0) {
      break;
    }

    await new Promise((resolve) => setTimeout(resolve, sleepMs));
  }

  return {
    lastResult,
    runCount,
    totalFailed,
    totalProcessed
  };
}
