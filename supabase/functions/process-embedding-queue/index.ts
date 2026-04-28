import { createServiceClient, requireServiceRoleInvocation } from "../_shared/auth.ts";

type ClaimRow = {
  recipe_id: string;
  attempt_count: number | null;
  queued_at: string | null;
  claimed_at: string | null;
};

type PayloadRow = {
  title: string | null;
  recipe_text: string | null;
  ingredient_text: string | null;
};

type QuotaRow = {
  granted: boolean;
  minute_requests_remaining: number;
  minute_tokens_remaining: number;
  day_requests_remaining: number;
  retry_after_seconds: number;
};

type QueueStatsRow = {
  queued_count: number;
  running_count: number;
  failed_count: number;
  completed_count: number;
  oldest_queued_at: string | null;
  minute_requests_used: number;
  minute_tokens_used: number;
  day_requests_used: number;
};

function asSingleRow<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }

  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function clampInteger(value: unknown, fallback: number, min: number, max: number) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, Math.floor(numeric)));
}

function estimateTokens(text: string) {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }

  return Math.max(1, Math.ceil(trimmed.length / 4));
}

function truncateError(value: string, maxLength = 500) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 3)}...` : value;
}

function computeRetryDelay(attemptCount: number) {
  const baseSeconds = 65;
  const scaled = baseSeconds * Math.max(attemptCount, 1);
  return Math.min(15 * 60, scaled);
}

async function callRecipeEmbedding(recipeId: string) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const response = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/functions/v1/recipe-embedding`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      recipe_id: recipeId
    })
  });

  const text = await response.text();

  return {
    ok: response.ok,
    status: response.status,
    text
  };
}

export async function handler(request: Request) {
  try {
    requireServiceRoleInvocation(request);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const maxJobs = clampInteger(body?.max_jobs, 12, 1, 50);
  const workerId = String(body?.worker_id ?? `edge:${crypto.randomUUID()}`);
  const requestCostPerRecipe = clampInteger(body?.request_cost_per_recipe, 1, 1, 4);
  const supabase = createServiceClient();

  const processedJobs: Array<{
    recipeId: string;
    requestCount: number;
    tokenCount: number;
  }> = [];
  const failedJobs: Array<{
    recipeId: string;
    status: number;
    error: string;
  }> = [];
  let rateLimitReason: string | null = null;

  while (processedJobs.length < maxJobs) {
    const { data: claimData, error: claimError } = await supabase.rpc("claim_next_recipe_embedding_job", {
      p_worker_id: workerId
    });

    if (claimError) {
      return Response.json({ error: claimError.message }, { status: 500 });
    }

    const claimRow = asSingleRow<ClaimRow>(claimData);
    if (!claimRow?.recipe_id) {
      break;
    }

    const { data: payloadData, error: payloadError } = await supabase.rpc("get_recipe_embedding_payload", {
      p_recipe_id: claimRow.recipe_id
    });

    if (payloadError) {
      await supabase.rpc("fail_recipe_embedding_job", {
        p_recipe_id: claimRow.recipe_id,
        p_error: truncateError(payloadError.message),
        p_provider_status: 500
      });
      failedJobs.push({
        recipeId: claimRow.recipe_id,
        status: 500,
        error: payloadError.message
      });
      continue;
    }

    const payloadRow = asSingleRow<PayloadRow>(payloadData);
    if (!payloadRow?.title || !payloadRow.recipe_text || !payloadRow.ingredient_text) {
      const errorMessage = "Recipe embedding payload is incomplete";
      await supabase.rpc("fail_recipe_embedding_job", {
        p_recipe_id: claimRow.recipe_id,
        p_error: errorMessage,
        p_provider_status: 400
      });
      failedJobs.push({
        recipeId: claimRow.recipe_id,
        status: 400,
        error: errorMessage
      });
      continue;
    }

    const tokenCount = estimateTokens(payloadRow.recipe_text) + estimateTokens(payloadRow.ingredient_text);
    const { data: quotaData, error: quotaError } = await supabase.rpc("reserve_recipe_embedding_quota", {
      p_request_count: requestCostPerRecipe,
      p_token_count: tokenCount
    });

    if (quotaError) {
      await supabase.rpc("release_recipe_embedding_job", {
        p_recipe_id: claimRow.recipe_id,
        p_error: truncateError(quotaError.message),
        p_delay_seconds: 65
      });
      return Response.json({ error: quotaError.message }, { status: 500 });
    }

    const quotaRow = asSingleRow<QuotaRow>(quotaData);
    if (!quotaRow?.granted) {
      await supabase.rpc("release_recipe_embedding_job", {
        p_recipe_id: claimRow.recipe_id,
        p_error: "Deferred until quota becomes available",
        p_delay_seconds: clampInteger(quotaRow?.retry_after_seconds, 65, 1, 24 * 60 * 60)
      });
      rateLimitReason = quotaRow?.day_requests_remaining === 0 ? "daily_request_limit" : "minute_limit";
      break;
    }

    const embedResponse = await callRecipeEmbedding(claimRow.recipe_id);

    if (embedResponse.ok) {
      const finishError = await supabase.rpc("finish_recipe_embedding_job", {
        p_recipe_id: claimRow.recipe_id,
        p_request_count: requestCostPerRecipe,
        p_token_count: tokenCount,
        p_provider_status: embedResponse.status
      });

      if (finishError.error) {
        return Response.json({ error: finishError.error.message }, { status: 500 });
      }

      processedJobs.push({
        recipeId: claimRow.recipe_id,
        requestCount: requestCostPerRecipe,
        tokenCount
      });
      continue;
    }

    const errorText = truncateError(embedResponse.text || `Embedding request failed with status ${embedResponse.status}`);
    const nextAttempt = (claimRow.attempt_count ?? 0) + 1;

    if (embedResponse.status === 429 || embedResponse.status >= 500) {
      await supabase.rpc("release_recipe_embedding_job", {
        p_recipe_id: claimRow.recipe_id,
        p_error: errorText,
        p_delay_seconds: computeRetryDelay(nextAttempt)
      });
      failedJobs.push({
        recipeId: claimRow.recipe_id,
        status: embedResponse.status,
        error: errorText
      });
      rateLimitReason = embedResponse.status === 429 ? "provider_429" : "provider_5xx";
      break;
    }

    await supabase.rpc("fail_recipe_embedding_job", {
      p_recipe_id: claimRow.recipe_id,
      p_error: errorText,
      p_provider_status: embedResponse.status
    });
    failedJobs.push({
      recipeId: claimRow.recipe_id,
      status: embedResponse.status,
      error: errorText
    });
  }

  const { data: statsData, error: statsError } = await supabase.rpc("get_recipe_embedding_queue_stats");
  if (statsError) {
    return Response.json({ error: statsError.message }, { status: 500 });
  }

  const statsRow = asSingleRow<QueueStatsRow>(statsData);

  return Response.json({
    ok: true,
    workerId,
    processedCount: processedJobs.length,
    failedCount: failedJobs.length,
    rateLimited: Boolean(rateLimitReason),
    rateLimitReason,
    processedJobs,
    failedJobs,
    queue: statsRow ?? null
  });
}

if (import.meta.main) {
  Deno.serve(handler);
}
