import { beforeEach, describe, expect, it, vi } from "vitest";

import { defaultPreset } from "@/lib/defaults";
import {
  addRecipeToDraft,
  archivePlan,
  asErrorMessage,
  ensureActiveDraft,
  ensureUserEntitlement,
  fetchArchivedPlans,
  fetchCurrentPlan,
  fetchDraft,
  fetchDraftRecipes,
  fetchLatestInventorySnapshot,
  fetchLatestPreset,
  fetchOnboardingOptions,
  fetchRecipeById,
  fetchRecommendations,
  fetchSourceReportCount,
  removeRecipeFromDraft,
  startPlan,
  toggleTask,
  toPremiumSummary,
  clonePreset,
  parseInventory,
  reportRecipeSource,
  requestPlanCompletion,
  savePreset
} from "@/lib/api";
import { supabase } from "@/lib/supabase";

vi.mock("@/lib/agent-logger", () => ({
  runTraceStep: async (_opts: unknown, work: () => unknown) => await work()
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: vi.fn(),
    functions: {
      invoke: vi.fn()
    },
    schema: vi.fn()
  }
}));

describe("api service functions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const recipeRows = [
    {
      id: "r1",
      title: "Recipe One",
      summary: "Summary",
      image_url: null,
      source_url: "https://example.com/r1",
      source_name: "Source",
      publisher_name: null,
      publisher_url: null,
      source_category: null,
      source_area: null,
      servings_default: 2,
      prep_time_minutes: 5,
      cook_time_minutes: 10,
      total_time_minutes: 15,
      meal_role: "dinner",
      cuisine_tags: ["Mexican"],
      dietary_tags: [],
      dish_type_tags: [],
      goal_tags: ["meal-prep"],
      max_repeat_uses: 2,
      meal_prep_score: 0.8,
      quality_score: null,
      quality_score_source: null,
      source_rating_value: null,
      source_rating_count: null,
      source_rating_scale: null,
      hosted_content_status: "external_only",
      recipe_contents: null,
      recipe_ingredients: [
        {
          normalized_ingredient_id: "ing-1",
          raw_text: "Chicken",
          quantity_value: 1,
          quantity_unit: "lb",
          normalized_quantity_base: 16,
          normalized_base_unit: "oz",
          normalized_ingredients: { display_name: "Chicken" }
        }
      ]
    },
    {
      id: "r2",
      title: "Recipe Two",
      summary: "Summary",
      image_url: null,
      source_url: "https://example.com/r2",
      source_name: "Source",
      publisher_name: null,
      publisher_url: null,
      source_category: null,
      source_area: null,
      servings_default: 2,
      prep_time_minutes: 5,
      cook_time_minutes: 10,
      total_time_minutes: 15,
      meal_role: "dinner",
      cuisine_tags: ["Mexican"],
      dietary_tags: [],
      dish_type_tags: [],
      goal_tags: ["meal-prep"],
      max_repeat_uses: 2,
      meal_prep_score: 0.8,
      quality_score: null,
      quality_score_source: null,
      source_rating_value: null,
      source_rating_count: null,
      source_rating_scale: null,
      hosted_content_status: "external_only",
      recipe_contents: null,
      recipe_ingredients: [
        {
          normalized_ingredient_id: "ing-2",
          raw_text: "Salt",
          quantity_value: 1,
          quantity_unit: "tsp",
          normalized_quantity_base: 1,
          normalized_base_unit: "tsp",
          normalized_ingredients: { display_name: "Salt" }
        }
      ]
    }
  ];
  it("ensureUserEntitlement maps RPC response", async () => {
    (supabase.rpc as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: {
        owner_id: "u1",
        plan: "free",
        free_completed_plan_count: 0,
        free_completed_plan_limit: 1,
        premium_current_period_end: null
      },
      error: null
    });

    const result = await ensureUserEntitlement();
    expect(result.ownerId).toBe("u1");
    expect(result.plan).toBe("free");
  });

  it("fetchOnboardingOptions normalizes distinct sorted tags", async () => {
    (supabase.rpc as ReturnType<typeof vi.fn>).mockReturnValueOnce({
      maybeSingle: async () => ({
        data: {
          cuisine_options: ["Thai", "Mexican", "Thai", ""],
          dietary_options: ["Vegetarian", "Gluten-Free", "Vegetarian"],
          goal_tag_options: ["meal-prep", "high-protein", null]
        },
          error: null
      })
    });

    const options = await fetchOnboardingOptions();
    expect(options.cuisines).toEqual(["Mexican", "Thai"]);
    expect(options.dietaryTags).toEqual(["Gluten-Free", "Vegetarian"]);
    expect(options.goalTags).toEqual(["high-protein", "meal-prep"]);
  });

  it("fetchLatestPreset returns mapped preset", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: () => ({
        select: () => ({
          order: () => ({
            limit: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "p1",
                  name: "Preset",
                  horizon_days: 7,
                  target_recipe_count: 3,
                  eater_count: 2,
                  appetite_profile: "normal",
                  cuisines: ["Mexican"],
                  dietary_tags: [],
                  goal_tags: ["meal-prep"],
                  max_prep_minutes: 30,
                  effort_level: 3,
                  preset_baseline_items: [{ item_name: "Salt" }],
                  preset_equipment: [{ equipment_name: "Oven" }]
                },
                error: null
              })
            })
          })
        })
      })
    });

    const result = await fetchLatestPreset();
    expect(result?.id).toBe("p1");
    expect(result?.baselineItems).toEqual(["Salt"]);
  });

  it("savePreset returns preset and draft ids", async () => {
    (supabase.rpc as ReturnType<typeof vi.fn>).mockReturnValueOnce({
      returns: () => ({
        single: async () => ({
          data: { preset_id: "p2", draft_id: "d2" },
          error: null
        })
      })
    });

    const preset = {
      ...defaultPreset,
      id: "p1"
    };

    const result = await savePreset(preset);
    expect(result.presetId).toBe("p2");
    expect(result.draftId).toBe("d2");
  });

  it("ensureActiveDraft returns draft id", async () => {
    (supabase.rpc as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: "draft-1",
      error: null
    });

    const draftId = await ensureActiveDraft("preset-1", 3);
    expect(draftId).toBe("draft-1");
  });

  it("fetchDraft returns selected recipe ids", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: (table: string) => {
        if (table === "plan_drafts") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "draft-1",
                    status: "active",
                    target_recipe_count: 3,
                    selected_recipe_count: 1
                  },
                  error: null
                })
              })
            })
          };
        }
        if (table === "plan_draft_recipes") {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  returns: async () => ({
                    data: [{ recipe_id: "r1", selection_order: 1 }],
                    error: null
                  })
                })
              })
            })
          };
        }
        return {};
      }
    });

    const draft = await fetchDraft("draft-1");
    expect(draft?.selectedRecipeIds).toEqual(["r1"]);
  });

  it("fetchLatestInventorySnapshot returns null when no snapshot", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            order: () => ({
              limit: () => ({
                maybeSingle: async () => ({ data: null, error: null })
              })
            })
          })
        })
      })
    });

    const result = await fetchLatestInventorySnapshot();
    expect(result).toBeNull();
  });

  it("parseInventory calls edge function", async () => {
    (supabase.functions.invoke as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { ok: true, snapshotId: "snap-1", itemCount: 2 },
      error: null
    });

    const result = await parseInventory({ rawText: "milk" });
    expect(result.snapshotId).toBe("snap-1");
  });

  it("requestPlanCompletion surfaces edge error code", async () => {
    (supabase.functions.invoke as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { error: "premium_required", code: "premium_required" },
      error: null
    });

    await expect(requestPlanCompletion("draft-1")).rejects.toMatchObject({ code: "premium_required" });
  });

  it("fetchSourceReportCount maps rpc count", async () => {
    (supabase.rpc as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: 4,
      error: null
    });

    const count = await fetchSourceReportCount();
    expect(count).toBe(4);
  });

  it("reportRecipeSource returns payload", async () => {
    (supabase.functions.invoke as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { ok: true },
      error: null
    });

    const result = await reportRecipeSource("recipe-1");
    expect(result.ok).toBe(true);
  });

  it("addRecipeToDraft inserts a row", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: () => ({
        insert: async () => ({ error: null })
      })
    });

    await addRecipeToDraft("draft-1", "recipe-1", 1);
    expect(supabase.schema).toHaveBeenCalled();
  });

  it("removeRecipeFromDraft deletes row", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: () => ({
        delete: () => ({
          eq: () => ({
            eq: async () => ({ error: null })
          })
        })
      })
    });

    await removeRecipeFromDraft("draft-1", "recipe-1");
    expect(supabase.schema).toHaveBeenCalled();
  });

  it("fetchDraftRecipes maps draft recipes", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: (table: string) => ({
        select: () => ({
          in: (_field: string, ids: string[]) => ({
            returns: async () => ({
              data: recipeRows.filter((row) => ids.includes(row.id)),
              error: null
            })
          })
        })
      })
    });

    const draft = {
      id: "draft-1",
      status: "active",
      targetRecipeCount: 2,
      selectedRecipeCount: 1,
      selectedRecipeIds: ["r1"]
    };
    const preset = { ...defaultPreset, id: "preset-1" };
    const inventory = {
      id: "snap-1",
      rawInputText: "",
      parseStatus: "completed",
      ingredientIds: ["ing-1"],
      displayNames: ["Chicken"]
    };

    const recipes = await fetchDraftRecipes(draft, preset, inventory);
    expect(recipes.length).toBe(1);
    expect(recipes[0]?.id).toBe("r1");
  });

  it("fetchRecipeById returns mapped recipe", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: () => ({
        select: () => ({
          in: (_field: string, ids: string[]) => ({
            returns: async () => ({
              data: recipeRows.filter((row) => ids.includes(row.id)),
              error: null
            })
          })
        })
      })
    });

    const preset = { ...defaultPreset, id: "preset-1" };
    const recipe = await fetchRecipeById("r1", preset, [], null, new Map());
    expect(recipe?.id).toBe("r1");
  });

  it("fetchRecommendations returns ranked recipes", async () => {
    (supabase.functions.invoke as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { embedding: [0.1, 0.2] },
      error: null
    });

    (supabase.rpc as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [
        {
          recipe_id: "r2",
          ingredient_overlap_count: 1,
          inventory_overlap_count: 1,
          new_items_count: 1,
          compatibility_score: 1,
          fit_summary: "Fits",
          reason_json: []
        }
      ],
      error: null
    });

    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: () => ({
        select: () => ({
          in: (_field: string, ids: string[]) => ({
            returns: async () => ({
              data: recipeRows.filter((row) => ids.includes(row.id)),
              error: null
            })
          })
        })
      })
    });

    const draft = {
      id: "draft-1",
      status: "active",
      targetRecipeCount: 2,
      selectedRecipeCount: 1,
      selectedRecipeIds: ["r1"]
    };
    const preset = { ...defaultPreset, id: "preset-1" };
    const inventory = {
      id: "snap-1",
      rawInputText: "",
      parseStatus: "completed",
      ingredientIds: ["ing-1"],
      displayNames: ["Chicken"]
    };

    const results = await fetchRecommendations(draft, preset, inventory, [], undefined);
    expect(results.length).toBe(1);
    expect(results[0]?.id).toBe("r2");
  });

  it("fetchCurrentPlan maps plan data", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: (table: string) => {
        if (table === "finished_plans") {
          return {
            select: () => ({
              in: () => ({
                order: () => ({
                  limit: () => ({
                    returns: async () => ({
                      data: [
                        {
                          id: "plan-1",
                          title: "Plan",
                          status: "ready",
                          estimated_meals_covered: 4,
                          estimated_total_cost_cents: 1200,
                          reuse_score: 0.8,
                          target_recipe_count: 2,
                          selected_recipe_count: 1,
                          added_recipe_count: 1,
                          leftover_disclosure: [],
                          started_at: null,
                          archived_at: null
                        }
                      ],
                      error: null
                    })
                  })
                })
              })
            })
          };
        }
        if (table === "plan_recipes") {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  returns: async () => ({
                    data: [
                      { recipe_id: "r1", pick_source: "user", sort_order: 1, estimated_meal_uses: 2 },
                      { recipe_id: "r2", pick_source: "system", sort_order: 2, estimated_meal_uses: 2 }
                    ],
                    error: null
                  })
                })
              })
            })
          };
        }
        if (table === "plan_tasks") {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  returns: async () => ({
                    data: [{ id: "t1", title: "Task", details: "Do it", est_minutes: 5, status: "pending", completed_at: null }],
                    error: null
                  })
                })
              })
            })
          };
        }
        if (table === "plan_blocks") {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  returns: async () => ({
                    data: [{ id: "b1", label: "Block", meal_role: "dinner", explanation: "Cook", recipe_id: "r1" }],
                    error: null
                  })
                })
              })
            })
          };
        }
        if (table === "plan_swap_suggestions") {
          return {
            select: () => ({
              eq: () => ({
                returns: async () => ({
                  data: [],
                  error: null
                })
              })
            })
          };
        }
        if (table === "grocery_lists") {
          return {
            select: () => ({
              eq: () => ({
                returns: async () => ({
                  data: [{ id: "g1", estimated_total_cost_cents: 1200, market_accuracy_score: 0.9 }],
                  error: null
                })
              })
            })
          };
        }
        if (table === "grocery_list_items") {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  returns: async () => ({
                    data: [
                      {
                        id: "i1",
                        display_name: "Chicken",
                        quantity_display: "1 lb",
                        aisle_label: "A1",
                        temp_zone: "cold",
                        item_state: "to_buy",
                        notes: null
                      }
                    ],
                    error: null
                  })
                })
              })
            })
          };
        }
        if (table === "recipes") {
          return {
            select: () => ({
              in: (_field: string, ids: string[]) => ({
                returns: async () => ({
                  data: recipeRows.filter((row) => ids.includes(row.id)),
                  error: null
                })
              })
            })
          };
        }
        return {};
      }
    });

    const preset = { ...defaultPreset, id: "preset-1" };
    const current = await fetchCurrentPlan(preset, null);
    expect(current?.finishedPlan.id).toBe("plan-1");
    expect(current?.finishedPlan.groceryItems.length).toBe(1);
  });

  it("startPlan and archivePlan call RPCs", async () => {
    (supabase.rpc as ReturnType<typeof vi.fn>).mockResolvedValue({ error: null });
    await startPlan("plan-1");
    await archivePlan("plan-1");
    expect(supabase.rpc).toHaveBeenCalled();
  });

  it("toggleTask updates plan task", async () => {
    const update = vi.fn(() => ({
      eq: async () => ({ error: null })
    }));
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: () => ({
        update
      })
    });

    await toggleTask("task-1", true);
    await toggleTask("task-1", false);
    expect(supabase.schema).toHaveBeenCalled();
    expect(update).toHaveBeenLastCalledWith({ status: "pending", completed_at: null });
  });

  it("fetchArchivedPlans returns empty when no archived plans exist", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            order: () => ({
              returns: async () => ({ data: [], error: null })
            })
          })
        })
      })
    });

    await expect(fetchArchivedPlans()).resolves.toEqual([]);
  });

  it("fetchArchivedPlans returns task counts", async () => {
    (supabase.schema as ReturnType<typeof vi.fn>).mockReturnValue({
      from: (table: string) => {
        if (table === "finished_plans") {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  returns: async () => ({
                    data: [{ id: "plan-1", title: "Plan", archived_at: new Date().toISOString() }],
                    error: null
                  })
                })
              })
            })
          };
        }
        if (table === "plan_tasks") {
          return {
            select: () => ({
              in: () => ({
                returns: async () => ({
                  data: [{ plan_id: "plan-1", status: "completed" }],
                  error: null
                })
              })
            })
          };
        }
        return {};
      }
    });

    const plans = await fetchArchivedPlans();
    expect(plans.length).toBe(1);
    expect(plans[0]?.completedTasks).toBe(1);
  });

  it("clonePreset returns default when null", () => {
    const preset = clonePreset(null);
    expect(preset.id).toBeNull();
  });

  it("toPremiumSummary reflects entitlement", () => {
    expect(toPremiumSummary(null).premium).toBe(false);
    expect(
      toPremiumSummary({
        ownerId: "u1",
        plan: "premium",
        freeCompletedPlanCount: 0,
        freeCompletedPlanLimit: 1,
        premiumCurrentPeriodEnd: null
      }).premium
    ).toBe(true);
  });

  it("asErrorMessage favors Error.message", () => {
    expect(asErrorMessage(new Error("boom"), "fallback")).toBe("boom");
  });

  it("reportRecipeSource throws edge and payload errors", async () => {
    (supabase.functions.invoke as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ data: null, error: { message: "network" } })
      .mockResolvedValueOnce({ data: { error: "duplicate" }, error: null });

    await expect(reportRecipeSource("recipe-1")).rejects.toThrow("network");
    await expect(reportRecipeSource("recipe-1")).rejects.toThrow("duplicate");
  });
});
