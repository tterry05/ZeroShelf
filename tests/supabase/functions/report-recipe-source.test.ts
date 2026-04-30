import { assertEquals } from "jsr:@std/assert";

import { handler } from "../../../supabase/functions/report-recipe-source/index.ts";
import * as auth from "../../../supabase/functions/_shared/auth.ts";
import { jsonRequest, readJson, stubModule } from "./_helpers.ts";

Deno.test("report-recipe-source requires recipeId", async () => {
  const response = await handler(jsonRequest("http://localhost", { }));
  assertEquals(response.status, 400);
});

Deno.test("report-recipe-source enforces auth", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => {
    throw new Error("Unauthorized");
  });

  const response = await handler(jsonRequest("http://localhost", { recipeId: "r1" }));
  assertEquals(response.status, 401);

  restoreUser.restore();
});

Deno.test("report-recipe-source reports via RPC", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => "user-1");
  const restoreClient = stubModule(auth, "createServiceClient", () =>
    ({
      schema() {
        return {
          from() {
            return {
              select() {
                return {
                  eq() {
                    return {
                      maybeSingle: async () => ({ data: { id: "r1" }, error: null })
                    };
                  }
                };
              }
            };
          }
        };
      },
      rpc: async () => ({ data: "report-1", error: null })
    }) as any);

  const response = await handler(jsonRequest("http://localhost", { recipeId: "r1" }));
  const payload = await readJson<{ ok: boolean; reportId: string }>(response);
  assertEquals(payload.ok, true);
  assertEquals(payload.reportId, "report-1");

  restoreUser.restore();
  restoreClient.restore();
});
