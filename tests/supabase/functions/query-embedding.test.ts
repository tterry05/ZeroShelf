import { assertEquals } from "jsr:@std/assert";

import { handler } from "../../../supabase/functions/query-embedding/index.ts";
import * as auth from "../../../supabase/functions/_shared/auth.ts";
import * as gemini from "../../../supabase/functions/_shared/gemini.ts";
import { jsonRequest, readJson, stubModule } from "./_helpers.ts";

function serviceRoleHeader() {
  const payload = btoa(JSON.stringify({ role: "service_role" }));
  return `Bearer header.${payload}.sig`;
}

Deno.test("query-embedding rejects missing auth", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => {
    throw new Error("Invalid user");
  });
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => {
    throw new Error("Forbidden");
  });

  const response = await handler(jsonRequest("http://localhost", { query: "hello" }));
  assertEquals(response.status, 401);

  restoreUser.restore();
  restoreService.restore();
});

Deno.test("query-embedding returns stored recipe embedding", async () => {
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
                      maybeSingle: async () => ({
                        data: { embedding: [0.1, 0.2], ingredient_embedding: null },
                        error: null
                      })
                    };
                  }
                };
              }
            };
          }
        };
      }
    }) as any);

  const response = await handler(jsonRequest("http://localhost", { recipeId: "r1" }));
  const payload = await readJson<{ embedding: number[] }>(response);
  assertEquals(payload.embedding.length, 2);

  restoreUser.restore();
  restoreClient.restore();
});

Deno.test("query-embedding falls back to RPC and gemini embed", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => "user-1");
  const restoreEmbed = stubModule(gemini, "embedText", async () => [0.5, 0.6, 0.7]);
  const restoreClient = stubModule(auth, "createServiceClient", () =>
    ({
      schema(schemaName: string) {
        return {
          from(tableName: string) {
            if (schemaName === "catalog" && tableName === "recipes") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({
                          data: { embedding: null, ingredient_embedding: null, title: "Recipe" },
                          error: null
                        })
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
      rpc: async (name: string) => {
        if (name.includes("format_recipe")) {
          return { data: "recipe text", error: null };
        }
        return { data: null, error: { message: "missing" } };
      }
    }) as any);

  const response = await handler(jsonRequest("http://localhost", { recipeId: "r2" }));
  const payload = await readJson<{ embedding: number[] }>(response);
  assertEquals(payload.embedding.length, 3);

  restoreUser.restore();
  restoreEmbed.restore();
  restoreClient.restore();
});

Deno.test("query-embedding handles query embedding path", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => "user-1");
  const restoreEmbed = stubModule(gemini, "embedText", async () => [1, 2, 3]);
  const restoreClient = stubModule(auth, "createServiceClient", () => ({}) as any);

  const response = await handler(jsonRequest("http://localhost", { query: "tacos" }));
  const payload = await readJson<{ embedding: number[] }>(response);
  assertEquals(payload.embedding.length, 3);

  restoreUser.restore();
  restoreEmbed.restore();
  restoreClient.restore();
});

Deno.test("query-embedding accepts verified service role JWT", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => {
    throw new Error("Invalid user");
  });
  const restoreService = stubModule(auth, "requireServiceRoleInvocation", () => {
    throw new Error("Forbidden");
  });
  const restoreEmbed = stubModule(gemini, "embedText", async () => [9, 9]);
  const restoreClient = stubModule(auth, "createServiceClient", () => ({}) as any);

  const response = await handler(
    jsonRequest(
      "http://localhost",
      { query: "soup" },
      { headers: { Authorization: serviceRoleHeader() } }
    )
  );
  assertEquals(response.status, 200);

  restoreUser.restore();
  restoreService.restore();
  restoreEmbed.restore();
  restoreClient.restore();
});
