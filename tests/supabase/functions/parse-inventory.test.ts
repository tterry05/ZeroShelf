import { assertEquals } from "jsr:@std/assert";

import { handler } from "../../../supabase/functions/parse-inventory/index.ts";
import * as auth from "../../../supabase/functions/_shared/auth.ts";
import * as gemini from "../../../supabase/functions/_shared/gemini.ts";
import { jsonRequest, readJson, stubModule } from "./_helpers.ts";

Deno.test("parse-inventory returns 400 for missing rawText", async () => {
  const response = await handler(jsonRequest("http://localhost", { presetId: null }));
  assertEquals(response.status, 400);
  const payload = await readJson<{ error: string }>(response);
  assertEquals(payload.error, "rawText or attachment is required");
});

Deno.test("parse-inventory rejects non-premium users", async () => {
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
                      maybeSingle: async () => ({ data: { plan: "free" }, error: null })
                    };
                  }
                };
              }
            };
          }
        };
      }
    }) as any);

  const response = await handler(jsonRequest("http://localhost", { rawText: "milk" }));
  assertEquals(response.status, 402);

  restoreUser.restore();
  restoreClient.restore();
});

Deno.test("parse-inventory stores parsed items and completes snapshot", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => "user-1");
  const restoreGemini = stubModule(gemini, "callGeminiJson", async () => ({
    items: [
      {
        display_name: "Milk",
        canonical_hint: "milk",
        quantity_value: 1,
        quantity_unit: "gallon",
        note: null
      }
    ]
  }));

  let insertedItems = 0;
  const restoreClient = stubModule(auth, "createServiceClient", () =>
    ({
      schema(schemaName: string) {
        return {
          from(tableName: string) {
            if (schemaName === "billing" && tableName === "user_entitlements") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({ data: { plan: "premium" }, error: null })
                      };
                    }
                  };
                }
              };
            }

            if (schemaName === "planner" && tableName === "inventory_snapshots") {
              return {
                insert() {
                  return {
                    select() {
                      return {
                        single: async () => ({ data: { id: "snap-1" }, error: null })
                      };
                    }
                  };
                },
                update() {
                  return {
                    eq: async () => ({ error: null })
                  };
                }
              };
            }

            if (schemaName === "planner" && tableName === "inventory_items") {
              return {
                insert: async (rows: Array<unknown>) => {
                  insertedItems = rows.length;
                  return { error: null };
                }
              };
            }

            if (schemaName === "catalog" && tableName === "normalized_ingredients") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        limit() {
                          return {
                            maybeSingle: async () => ({ data: null, error: null })
                          };
                        }
                      };
                    },
                    ilike() {
                      return {
                        limit() {
                          return {
                            maybeSingle: async () => ({ data: null, error: null })
                          };
                        }
                      };
                    }
                  };
                }
              };
            }

            throw new Error(`Unexpected table ${schemaName}.${tableName}`);
          }
        };
      }
    }) as any);

  const response = await handler(jsonRequest("http://localhost", { rawText: "Milk" }));
  const payload = await readJson<{ ok: boolean; snapshotId: string; itemCount: number }>(response);

  assertEquals(response.status, 200);
  assertEquals(payload.ok, true);
  assertEquals(payload.snapshotId, "snap-1");
  assertEquals(payload.itemCount, 1);
  assertEquals(insertedItems, 1);

  restoreUser.restore();
  restoreGemini.restore();
  restoreClient.restore();
});
