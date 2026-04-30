import { assertEquals } from "jsr:@std/assert";

import { handler } from "../../../supabase/functions/recipe-embedding/index.ts";
import * as auth from "../../../supabase/functions/_shared/auth.ts";
import * as gemini from "../../../supabase/functions/_shared/gemini.ts";
import { jsonRequest, readJson, stubModule } from "./_helpers.ts";

Deno.test("recipe-embedding enforces service role", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => {
    throw new Error("Forbidden");
  });

  const response = await handler(jsonRequest("http://localhost", { recipe_id: "r1" }));
  assertEquals(response.status, 403);

  restoreService.restore();
});

Deno.test("recipe-embedding handles missing recipe", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);
  const restoreClient = stubModule(auth, "createServiceClient", () =>
    ({
      schema(schemaName: string) {
        return {
          from(tableName: string) {
            if (schemaName === "ops" && tableName === "recipe_embedding_jobs") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({ data: null, error: null })
                      };
                    }
                  };
                },
                upsert: async () => ({ error: null }),
                update() {
                  return {
                    eq: async () => ({ error: null })
                  };
                }
              };
            }
            if (schemaName === "catalog" && tableName === "recipes") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({ data: null, error: null })
                      };
                    }
                  };
                }
              };
            }
            throw new Error(`Unexpected ${schemaName}.${tableName}`);
          }
        };
      },
      rpc: async () => ({ data: null, error: null })
    }) as any);

  const response = await handler(jsonRequest("http://localhost", { recipe_id: "missing" }));
  const payload = await readJson<{ error: string }>(response);
  assertEquals(response.status, 400);
  assertEquals(payload.error, "Recipe metadata not found");

  restoreService.restore();
  restoreClient.restore();
});

Deno.test("recipe-embedding completes job on success", async () => {
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => undefined);
  const restoreEmbed = stubModule(gemini, "embedTexts", async () => [
    [0.2, 0.3, 0.4],
    [0.5, 0.6, 0.7]
  ]);
  let updatedRecipe = false;
  let completedJob = false;

  const restoreClient = stubModule(auth, "createServiceClient", () =>
    ({
      schema(schemaName: string) {
        return {
          from(tableName: string) {
            if (schemaName === "ops" && tableName === "recipe_embedding_jobs") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({ data: { attempt_count: 1 }, error: null })
                      };
                    }
                  };
                },
                upsert: async () => ({ error: null }),
                update(payload: Record<string, unknown>) {
                  return {
                    eq: async () => {
                      if (payload.status === "completed") {
                        completedJob = true;
                      }
                      return { error: null };
                    }
                  };
                }
              };
            }
            if (schemaName === "catalog" && tableName === "recipes") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({ data: { title: "Recipe" }, error: null })
                      };
                    }
                  };
                },
                update() {
                  return {
                    eq: async () => {
                      updatedRecipe = true;
                      return { error: null };
                    }
                  };
                }
              };
            }
            throw new Error(`Unexpected ${schemaName}.${tableName}`);
          }
        };
      },
      rpc: async () => ({ data: "text", error: null })
    }) as any);

  const response = await handler(jsonRequest("http://localhost", { recipe_id: "r1" }));
  const payload = await readJson<{ ok: boolean; recipeId: string }>(response);
  assertEquals(response.status, 200);
  assertEquals(payload.ok, true);
  assertEquals(updatedRecipe, true);
  assertEquals(completedJob, true);

  restoreService.restore();
  restoreEmbed.restore();
  restoreClient.restore();
});
