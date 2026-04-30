import { assertEquals, assertMatch } from "jsr:@std/assert";

import { handler } from "../../../supabase/functions/process-embedding-queue/index.ts";
import * as auth from "../../../supabase/functions/_shared/auth.ts";
import { jsonRequest, readJson, stubModule, withEnv } from "./_helpers.ts";

Deno.test("process-embedding-queue enforces service role", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => {
    throw new Error("Forbidden");
  });

  const response = await handler(jsonRequest("http://localhost", {}));
  assertEquals(response.status, 403);

  restoreService.restore();
});

Deno.test("process-embedding-queue returns cleanly when no jobs are queued", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);
  const restoreClient = stubModule(auth, "createServiceClient", () =>
    ({
      rpc(name: string) {
        if (name === "claim_next_recipe_embedding_job") {
          return Promise.resolve({ data: [], error: null });
        }

        if (name === "get_recipe_embedding_queue_stats") {
          return Promise.resolve({
            data: [
              {
                queued_count: 0,
                running_count: 0,
                failed_count: 0,
                completed_count: 0,
                oldest_queued_at: null,
                minute_requests_used: 0,
                minute_tokens_used: 0,
                day_requests_used: 0
              }
            ],
            error: null
          });
        }

        throw new Error(`Unexpected rpc ${name}`);
      }
    }) as any);

  const response = await handler(jsonRequest("http://localhost", {}));
  const payload = await readJson<{
    ok: boolean;
    processedCount: number;
    failedCount: number;
    queue: { queued_count: number };
  }>(response);

  assertEquals(response.status, 200);
  assertEquals(payload.ok, true);
  assertEquals(payload.processedCount, 0);
  assertEquals(payload.failedCount, 0);
  assertEquals(payload.queue.queued_count, 0);

  restoreService.restore();
  restoreClient.restore();
});

Deno.test("process-embedding-queue requeues when quota is exhausted", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const restoreClient = stubModule(auth, "createServiceClient", () =>
    ({
      rpc(name: string, args: Record<string, unknown>) {
        calls.push({ name, args });

        if (name === "claim_next_recipe_embedding_job") {
          return Promise.resolve({
            data: [
              {
                recipe_id: "recipe-1",
                attempt_count: 2,
                queued_at: "2026-01-01T00:00:00.000Z",
                claimed_at: "2026-01-01T00:00:10.000Z"
              }
            ],
            error: null
          });
        }

        if (name === "get_recipe_embedding_payload") {
          return Promise.resolve({
            data: [
              {
                title: "Recipe",
                recipe_text: "title and recipe body",
                ingredient_text: "ingredient one, ingredient two"
              }
            ],
            error: null
          });
        }

        if (name === "reserve_recipe_embedding_quota") {
          return Promise.resolve({
            data: [
              {
                granted: false,
                minute_requests_remaining: 0,
                minute_tokens_remaining: 0,
                day_requests_remaining: 400,
                retry_after_seconds: 43
              }
            ],
            error: null
          });
        }

        if (name === "release_recipe_embedding_job") {
          return Promise.resolve({ data: null, error: null });
        }

        if (name === "get_recipe_embedding_queue_stats") {
          return Promise.resolve({
            data: [
              {
                queued_count: 1,
                running_count: 0,
                failed_count: 0,
                completed_count: 0,
                oldest_queued_at: "2026-01-01T00:00:00.000Z",
                minute_requests_used: 100,
                minute_tokens_used: 30000,
                day_requests_used: 600
              }
            ],
            error: null
          });
        }

        throw new Error(`Unexpected rpc ${name}`);
      }
    }) as any);

  const response = await withEnv(
    {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key"
    },
    () => handler(jsonRequest("http://localhost", { max_jobs: 5 }))
  );

  const payload = await readJson<{
    ok: boolean;
    processedCount: number;
    rateLimited: boolean;
    rateLimitReason: string;
  }>(response);

  assertEquals(response.status, 200);
  assertEquals(payload.ok, true);
  assertEquals(payload.processedCount, 0);
  assertEquals(payload.rateLimited, true);
  assertEquals(payload.rateLimitReason, "minute_limit");
  assertMatch(JSON.stringify(calls), /release_recipe_embedding_job/);

  restoreService.restore();
  restoreClient.restore();
});
