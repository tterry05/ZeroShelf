import { assertEquals } from "jsr:@std/assert";

import { handler } from "../../../supabase/functions/request-plan-completion/index.ts";
import * as auth from "../../../supabase/functions/_shared/auth.ts";
import * as gemini from "../../../supabase/functions/_shared/gemini.ts";
import { jsonRequest, readJson, stubModule } from "./_helpers.ts";

Deno.test("request-plan-completion rejects invalid JSON", async () => {
  const response = await handler(
    new Request("http://localhost", { method: "POST", body: "not-json" })
  );
  assertEquals(response.status, 400);
});

Deno.test("request-plan-completion requires draftId", async () => {
  const response = await handler(jsonRequest("http://localhost", { inventorySnapshotId: null }));
  assertEquals(response.status, 400);
});

Deno.test("request-plan-completion enforces auth", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => {
    throw new Error("Unauthorized");
  });

  const response = await handler(jsonRequest("http://localhost", { draftId: "draft-1" }));
  assertEquals(response.status, 401);

  restoreUser.restore();
});

Deno.test("request-plan-completion returns premium_required for free users", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => "user-1");
  const restoreEmbed = stubModule(gemini, "embedText", async () => [0.1, 0.2]);
  const restoreClient = stubModule(auth, "createServiceClient", () =>
    ({
      schema(schemaName: string) {
        return {
          from(tableName: string) {
            if (schemaName === "planner" && tableName === "plan_drafts") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({
                          data: {
                            id: "draft-1",
                            owner_id: "user-1",
                            updated_at: new Date().toISOString(),
                            target_recipe_count: 3,
                            presets: {
                              id: "preset-1",
                              name: "Preset",
                              horizon_days: 7,
                              eater_count: 2,
                              cuisines: [],
                              dietary_tags: [],
                              goal_tags: [],
                              preset_baseline_items: []
                            }
                          },
                          error: null
                        })
                      };
                    }
                  };
                },
                update() {
                  return {
                    eq: async () => ({ error: null })
                  };
                },
                update() {
                  return {
                    eq: async () => ({ error: null })
                  };
                }
              };
            }
            if (schemaName === "planner" && tableName === "plan_drafts") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({
                          data: {
                            id: "draft-1",
                            owner_id: "user-1",
                            updated_at: new Date().toISOString(),
                            target_recipe_count: 3,
                            presets: {
                              id: "preset-1",
                              name: "Preset",
                              horizon_days: 7,
                              eater_count: 2,
                              cuisines: [],
                              dietary_tags: [],
                              goal_tags: [],
                              preset_baseline_items: []
                            }
                          },
                          error: null
                        })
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
            if (schemaName === "planner" && tableName === "plan_draft_recipes") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        order: async () => ({ data: [], error: null })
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
            if (schemaName === "billing" && tableName === "user_entitlements") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({
                          data: {
                            plan: "free",
                            free_completed_plan_count: 1,
                            free_completed_plan_limit: 1
                          },
                          error: null
                        })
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
            if (schemaName === "catalog" && tableName === "recipes") {
              return {
                select() {
                  return {
                    in() {
                      return {
                        returns: async () => ({ data: [], error: null })
                      };
                    }
                  };
                }
              };
            }
            if (schemaName === "planner" && tableName === "inventory_items") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        returns: async () => ({ data: [], error: null })
                      };
                    }
                  };
                }
              };
            }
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
        };
      },
      rpc: async () => ({ data: [], error: null })
    }) as any);

  const response = await handler(jsonRequest("http://localhost", { draftId: "draft-1" }));
  const payload = await readJson<{ error: string }>(response);
  assertEquals(response.status, 402);
  assertEquals(payload.error, "premium_required");

  restoreUser.restore();
  restoreEmbed.restore();
  restoreClient.restore();
});

Deno.test("request-plan-completion completes request", async () => {
  const restoreUser = stubModule(auth, "requireUserId", async () => "user-1");
  const restoreEmbed = stubModule(gemini, "embedText", async () => [0.1, 0.2]);
  const restoreGemini = stubModule(gemini, "callGeminiJson", async () => ({
    title: "Plan",
    added_recipe_ids: [],
    recipe_summaries: [],
    blocks: [],
    leftovers: [],
    swap_suggestions: [],
    tasks: [],
    estimated_meals_covered: 4,
    reuse_score: 0.8
  }));

  const restoreClient = stubModule(auth, "createServiceClient", () => {
    return {
      schema(schemaName: string) {
        return {
          from(tableName: string) {
            if (schemaName === "planner" && tableName === "plan_drafts") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({
                          data: {
                            id: "draft-1",
                            owner_id: "user-1",
                            updated_at: new Date().toISOString(),
                            target_recipe_count: 3,
                            presets: {
                              id: "preset-1",
                              name: "Preset",
                              horizon_days: 7,
                              eater_count: 2,
                              cuisines: [],
                              dietary_tags: [],
                              goal_tags: [],
                              preset_baseline_items: []
                            }
                          },
                          error: null
                        })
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
            if (schemaName === "planner" && tableName === "plan_draft_recipes") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        order: async () => ({ data: [], error: null })
                      };
                    }
                  };
                }
              };
            }
            if (schemaName === "planner" && tableName === "inventory_items") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        returns: async () => ({ data: [], error: null })
                      };
                    }
                  };
                }
              };
            }
            if (schemaName === "catalog" && tableName === "recipes") {
              return {
                select() {
                  return {
                    in() {
                      return {
                        returns: async () => ({ data: [], error: null })
                      };
                    }
                  };
                }
              };
            }
            if (schemaName === "catalog" && tableName === "retail_skus") {
              return {
                select() {
                  return {
                    in() {
                      return {
                        returns: async () => ({ data: [], error: null })
                      };
                    }
                  };
                }
              };
            }
            if (schemaName === "billing" && tableName === "user_entitlements") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        maybeSingle: async () => ({
                          data: {
                            plan: "premium",
                            free_completed_plan_count: 0,
                            free_completed_plan_limit: 1
                          },
                          error: null
                        })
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
            if (schemaName === "planner" && tableName === "completion_requests") {
              return {
                select() {
                  return {
                    eq() {
                      return {
                        eq() {
                          return {
                            eq() {
                              return {
                                order() {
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
                      };
                    }
                  };
                },
                insert() {
                  return {
                    select() {
                      return {
                        single: async () => ({ data: { id: "req-1" }, error: null })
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
            if (schemaName === "planner" && tableName === "finished_plans") {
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
                insert() {
                  return {
                    select() {
                      return {
                        single: async () => ({ data: { id: "plan-1" }, error: null })
                      };
                    }
                  };
                }
              };
            }
            if (
              schemaName === "planner" &&
              ["plan_recipes", "plan_blocks", "plan_tasks", "grocery_list_items", "plan_swap_suggestions"].includes(tableName)
            ) {
              return {
                insert: async () => ({ error: null }),
                update() {
                  return {
                    eq: async () => ({ error: null })
                  };
                }
              };
            }
            if (schemaName === "planner" && tableName === "grocery_lists") {
              return {
                insert() {
                  return {
                    select() {
                      return {
                        single: async () => ({ data: { id: "grocery-1" }, error: null })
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
            return {
              update() {
                return {
                  eq: async () => ({ error: null })
                };
              }
            };
          }
        };
      },
      rpc: async () => ({ data: [], error: null })
    } as any;
  });

  const response = await handler(jsonRequest("http://localhost", { draftId: "draft-1" }));
  const payload = await readJson<{ ok: boolean; requestId: string; planId: string }>(response);
  assertEquals(response.status, 200);
  assertEquals(payload.ok, true);
  assertEquals(payload.requestId, "req-1");
  assertEquals(payload.planId, "plan-1");

  restoreUser.restore();
  restoreEmbed.restore();
  restoreGemini.restore();
  restoreClient.restore();
});
