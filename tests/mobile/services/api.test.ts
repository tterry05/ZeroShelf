import { describe, expect, it, vi } from "vitest";

import { defaultPreset } from "@/lib/defaults";
import { __test__ } from "@/lib/api";

vi.mock("@/lib/agent-logger", () => ({
  runTraceStep: async (_label: string, work: () => unknown) => await work()
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {}
}));

describe("api helpers", () => {
  it("formatQuantity returns raw text when missing value/unit", () => {
    expect(__test__.formatQuantity(null, "oz", "1 cup")).toBe("1 cup");
    expect(__test__.formatQuantity(2, null, "2 cups")).toBe("2 cups");
  });

  it("formatQuantity normalizes numeric values", () => {
    expect(__test__.formatQuantity(2, "oz", "raw")).toBe("2 oz");
    expect(__test__.formatQuantity(2.4, "oz", "raw")).toBe("2.4 oz");
    expect(__test__.formatQuantity(12.6, "oz", "raw")).toBe("13 oz");
  });

  it("asNumber/asString reject invalid values", () => {
    expect(__test__.asNumber(2)).toBe(2);
    expect(__test__.asNumber(Number.NaN)).toBeNull();
    expect(__test__.asNumber("2")).toBeNull();
    expect(__test__.asString("ok")).toBe("ok");
    expect(__test__.asString(2)).toBeNull();
  });

  it("inferEffortLabel/Level map values correctly", () => {
    expect(__test__.inferEffortLabel(null)).toBe(defaultPreset.effortLabel);
    expect(__test__.inferEffortLabel(1)).toBe("Low");
    expect(__test__.inferEffortLabel(4)).toBe("High");
    expect(__test__.inferEffortLevel("Low")).toBe(2);
    expect(__test__.inferEffortLevel("High")).toBe(4);
    expect(__test__.inferEffortLevel("Medium")).toBe(3);
  });

  it("buildReasons prioritizes inventory reuse and meal prep", () => {
    const reasons = __test__.buildReasons({
      overlapCount: 1,
      inventoryOverlapCount: 2,
      newItemsCount: 2,
      estimatedMealUses: 3
    });
    expect(reasons.some((reason) => reason.kind === "premium_inventory_use")).toBe(true);
    expect(reasons.some((reason) => reason.kind === "meal_prep")).toBe(true);
    expect(reasons.some((reason) => reason.kind === "low_new_item_count")).toBe(true);
  });

  it("buildReasons handles similar ingredients and many new items", () => {
    const reasons = __test__.buildReasons({
      overlapCount: 2,
      inventoryOverlapCount: 0,
      newItemsCount: 5,
      estimatedMealUses: 1
    });
    expect(reasons.map((reason) => reason.kind)).toEqual(["ingredient_similarity"]);
  });

  it("mapPresetRow fills defaults and filters recipe goals", () => {
    const preset = __test__.mapPresetRow({
      id: "p1",
      name: "Preset",
      horizon_days: 3,
      target_recipe_count: 2,
      eater_count: 1,
      appetite_profile: "light",
      cuisines: null,
      dietary_tags: ["vegetarian"],
      goal_tags: ["meal-prep", "snacks"],
      max_prep_minutes: null,
      effort_level: 5,
      preset_baseline_items: [{ item_name: "Salt" }],
      preset_equipment: null
    });

    expect(preset.maxPrepMinutes).toBe(defaultPreset.maxPrepMinutes);
    expect(preset.effortLabel).toBe("High");
    expect(preset.goalTags).toEqual(["meal-prep"]);
    expect(preset.equipment).toEqual([]);
  });

  it("parseInstructionSteps filters invalid entries", () => {
    const steps = __test__.parseInstructionSteps([
      { step_number: 1, text: "Step one", detail: "detail" },
      { stepNumber: 2, instruction: "Step two" },
      { body: "" },
      "bad"
    ]);
    expect(steps.length).toBe(2);
    expect(steps[0].stepNumber).toBe(1);
    expect(steps[1].stepNumber).toBe(2);
  });

  it("mapRecipeRow calculates pantry status and new item count", () => {
    const row = {
      id: "r1",
      title: "Recipe",
      summary: null,
      image_url: null,
      source_url: "http://example.com",
      source_name: "Source",
      publisher_name: null,
      publisher_url: null,
      source_category: null,
      source_area: null,
      servings_default: 4,
      prep_time_minutes: 10,
      cook_time_minutes: 10,
      total_time_minutes: 20,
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
        },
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
    } satisfies Parameters<typeof __test__.mapRecipeRow>[0];

    const context = {
      baselineItems: ["Salt"],
      eaterCount: 2,
      inventoryIngredientIds: new Set(["ing-1"]),
      selectedIngredientIds: new Set<string>()
    };

    const recipe = __test__.mapRecipeRow(row, context);
    const required = recipe.ingredients.filter((item) => item.pantryStatus === "required");
    expect(required.length).toBe(0);
    expect(recipe.newItemsCount).toBe(0);
  });
});
