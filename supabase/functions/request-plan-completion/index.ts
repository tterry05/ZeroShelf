import { createServiceClient, requireUserId } from "../_shared/auth.ts";
import { callGeminiJson, embedText, formatSearchQuery } from "../_shared/gemini.ts";
import { completionPrompt } from "../_shared/prompts.ts";
import { completionSchema } from "../_shared/schemas.ts";

type RecipeIngredientRow = {
  normalized_ingredient_id: string | null;
  raw_text: string;
  normalized_quantity_base: number | null;
  normalized_base_unit: string | null;
  quantity_value: number | null;
  quantity_unit: string | null;
  normalized_ingredients: { display_name: string | null } | null;
};

type RecipeRow = {
  id: string;
  title: string;
  summary: string | null;
  source_url: string;
  source_name: string;
  source_category: string | null;
  source_area: string | null;
  meal_role: "lunch" | "dinner" | "either";
  cuisine_tags: string[] | null;
  dietary_tags: string[] | null;
  dish_type_tags: string[] | null;
  goal_tags: string[] | null;
  servings_default: number | null;
  total_time_minutes: number | null;
  max_repeat_uses: number | null;
  meal_prep_score: number | null;
  image_url: string | null;
  recipe_ingredients: RecipeIngredientRow[];
};

type InventoryItemRow = {
  normalized_ingredient_id: string | null;
  display_name: string;
  normalized_quantity_base: number | null;
  normalized_base_unit: string | null;
};

type SkuRow = {
  id: string;
  normalized_ingredient_id: string;
  sku_name: string;
  package_quantity_base: number | null;
  package_base_unit: string | null;
  aisle_label: string | null;
  temp_zone: "cold" | "ambient" | null;
  last_known_price_cents: number | null;
};

type DraftContext = {
  ownerId: string;
  draftId: string;
  presetId: string;
  presetName: string;
  horizonDays: number;
  targetRecipeCount: number;
  eaterCount: number;
  baselineItems: string[];
  cuisines: string[];
  dietaryTags: string[];
  goalTags: string[];
  inventorySnapshotId: string | null;
  inventoryItems: InventoryItemRow[];
  selectedRecipes: RecipeRow[];
  candidateRanks: CandidateRankRow[];
  candidateRecipes: RecipeRow[];
  requestHash: string;
};

type CandidateReason = {
  kind:
    | "grocery_reuse"
    | "ingredient_similarity"
    | "complementary_variety"
    | "package_fit"
    | "meal_prep"
    | "low_new_item_count"
    | "premium_inventory_use";
  title: string;
  body: string;
};

type CandidateRankRow = {
  recipe_id: string;
  ingredient_overlap_count: number | null;
  inventory_overlap_count: number | null;
  new_items_count: number | null;
  complementary_variety_score: number | null;
  package_fit_score: number | null;
  compatibility_score: number | null;
  fit_summary: string | null;
  reason_json: CandidateReason[] | null;
};

type CompletionModelResponse = {
  title: string;
  added_recipe_ids: string[];
  recipe_summaries: Array<{
    recipe_id: string;
    fit_summary: string;
    new_items_count: number;
    estimated_meal_uses: number;
    reasons: Array<{
      kind:
        | "grocery_reuse"
        | "ingredient_similarity"
        | "complementary_variety"
        | "package_fit"
        | "meal_prep"
        | "low_new_item_count"
        | "premium_inventory_use";
      title: string;
      body: string;
    }>;
  }>;
  blocks: Array<{
    label: string;
    recipe_id: string;
    meal_role: "lunch" | "dinner" | "either";
    explanation: string;
  }>;
  leftovers: Array<{
    ingredient_name: string;
    amount: string;
    status: "acceptable_small" | "repair_recommended";
    note: string;
  }>;
  swap_suggestions: Array<{
    ingredient_name: string;
    outgoing_recipe_id: string | null;
    incoming_recipe_id: string | null;
    note: string;
  }>;
  tasks: Array<{
    title: string;
    details: string;
    est_minutes: number;
    recipe_id: string | null;
  }>;
  estimated_meals_covered: number;
  reuse_score: number;
};

function lowerSet(values: string[]) {
  return new Set(values.map((value) => value.trim().toLowerCase()));
}

function formatAmount(value: number | null, unit: string | null, fallback: string) {
  if (value == null || !unit) {
    return fallback;
  }

  const nextValue = Number.isInteger(value) ? `${value}` : value.toFixed(value < 10 ? 1 : 0);
  return `${nextValue} ${unit}`.trim();
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

async function sha256(input: string) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function uniqueText(values: Array<string | null | undefined>) {
  return [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))];
}

function buildIngredientSearchText(
  selectedRecipes: RecipeRow[],
  inventoryItems: InventoryItemRow[],
  styleFallback: string
) {
  const ingredientTerms = uniqueText([
    ...selectedRecipes.flatMap((recipe) =>
      recipe.recipe_ingredients.map((ingredient) => ingredient.normalized_ingredients?.display_name ?? ingredient.raw_text)
    ),
    ...inventoryItems.map((item) => item.display_name)
  ]);

  return ingredientTerms.length > 0 ? ingredientTerms.join(", ") : styleFallback;
}

function buildStyleSearchText(params: {
  presetName: string;
  cuisines: string[];
  goalTags: string[];
  dietaryTags: string[];
  selectedRecipes: RecipeRow[];
}) {
  const terms = uniqueText([
    params.presetName,
    ...params.cuisines,
    ...params.goalTags,
    ...params.dietaryTags,
    ...params.selectedRecipes.map((recipe) => recipe.title),
    ...params.selectedRecipes.flatMap((recipe) => recipe.dish_type_tags ?? []),
    ...params.selectedRecipes.flatMap((recipe) => recipe.goal_tags ?? []),
    ...params.selectedRecipes.flatMap((recipe) => recipe.cuisine_tags ?? [])
  ]);

  return terms.join(", ");
}

async function fetchRecipeRows(supabase: ReturnType<typeof createServiceClient>, recipeIds: string[]) {
  if (recipeIds.length === 0) {
    return [] as RecipeRow[];
  }

  const { data, error } = await supabase
    .schema("catalog")
    .from("recipes")
    .select(
      `
      id,
      title,
      summary,
      source_url,
      source_name,
      source_category,
      source_area,
      meal_role,
      cuisine_tags,
      dietary_tags,
      dish_type_tags,
      goal_tags,
      servings_default,
      total_time_minutes,
      max_repeat_uses,
      meal_prep_score,
      image_url,
      recipe_ingredients(
        normalized_ingredient_id,
        raw_text,
        normalized_quantity_base,
        normalized_base_unit,
        quantity_value,
        quantity_unit,
        normalized_ingredients(display_name)
      )
    `
    )
    .in("id", recipeIds)
    .returns<RecipeRow[]>();

  if (error) {
    throw new Error(error.message);
  }

  const order = new Map(recipeIds.map((id, index) => [id, index]));
  return (data ?? []).sort((left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0));
}

async function fetchInventoryItems(
  supabase: ReturnType<typeof createServiceClient>,
  inventorySnapshotId: string | null
) {
  if (!inventorySnapshotId) {
    return [] as InventoryItemRow[];
  }

  const { data, error } = await supabase
    .schema("planner")
    .from("inventory_items")
    .select("normalized_ingredient_id, display_name, normalized_quantity_base, normalized_base_unit")
    .eq("snapshot_id", inventorySnapshotId)
    .returns<InventoryItemRow[]>();

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

async function fetchCandidateRanks(params: {
  supabase: ReturnType<typeof createServiceClient>;
  presetName: string;
  cuisines: string[];
  dietaryTags: string[];
  goalTags: string[];
  baselineItems: string[];
  inventoryItems: InventoryItemRow[];
  selectedRecipeIds: string[];
  selectedRecipes: RecipeRow[];
  targetRecipeCount: number;
}) {
  const styleSearchText = buildStyleSearchText({
    presetName: params.presetName,
    cuisines: params.cuisines,
    goalTags: params.goalTags,
    dietaryTags: params.dietaryTags,
    selectedRecipes: params.selectedRecipes
  });
  const ingredientSearchText = buildIngredientSearchText(params.selectedRecipes, params.inventoryItems, styleSearchText);

  const [ingredientEmbedding, styleEmbedding] = await Promise.all([
    embedText(formatSearchQuery(ingredientSearchText), {
      taskType: "RETRIEVAL_QUERY"
    }),
    embedText(formatSearchQuery(styleSearchText), {
      taskType: "RETRIEVAL_QUERY"
    })
  ]);

  const inventoryIngredientIds = params.inventoryItems
    .map((item) => item.normalized_ingredient_id)
    .filter((value): value is string => Boolean(value));

  const { data, error } = await params.supabase.rpc("rank_recipe_candidates", {
    p_ingredient_query_embedding: ingredientEmbedding,
    p_style_query_embedding: styleEmbedding,
    p_selected_recipe_ids: params.selectedRecipeIds,
    p_inventory_ingredient_ids: inventoryIngredientIds,
    p_baseline_items: params.baselineItems,
    p_cuisine_tags: params.cuisines,
    p_goal_tags: params.goalTags,
    p_match_count: Math.max(params.targetRecipeCount * 3, 12)
  });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as CandidateRankRow[];
}

async function fetchSkuRows(
  supabase: ReturnType<typeof createServiceClient>,
  recipes: RecipeRow[]
) {
  const ingredientIds = [...new Set(
    recipes.flatMap((recipe) =>
      recipe.recipe_ingredients
        .map((ingredient) => ingredient.normalized_ingredient_id)
        .filter((value): value is string => Boolean(value))
    )
  )];

  if (ingredientIds.length === 0) {
    return [] as SkuRow[];
  }

  const { data, error } = await supabase
    .schema("catalog")
    .from("retail_skus")
    .select(
      "id, normalized_ingredient_id, sku_name, package_quantity_base, package_base_unit, aisle_label, temp_zone, last_known_price_cents"
    )
    .in("normalized_ingredient_id", ingredientIds)
    .returns<SkuRow[]>();

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

async function fetchDraftContext(
  supabase: ReturnType<typeof createServiceClient>,
  draftId: string,
  ownerId: string,
  inventorySnapshotIdOverride: string | null
): Promise<DraftContext> {
  const { data: draftRow, error: draftError } = await supabase
    .schema("planner")
    .from("plan_drafts")
    .select(
      `
      id,
      owner_id,
      updated_at,
      target_recipe_count,
      preset_id,
      presets!inner(
        id,
        name,
        horizon_days,
        eater_count,
        cuisines,
        dietary_tags,
        goal_tags,
        preset_baseline_items(item_name)
      )
    `
    )
    .eq("id", draftId)
    .maybeSingle();

  if (draftError) {
    throw new Error(draftError.message);
  }

  if (!draftRow) {
    throw new Error("Draft not found");
  }

  if (draftRow.owner_id !== ownerId) {
    throw new Error("Forbidden");
  }

  const { data: selectedRows, error: selectedError } = await supabase
    .schema("planner")
    .from("plan_draft_recipes")
    .select("recipe_id")
    .eq("draft_id", draftId)
    .order("selection_order", { ascending: true });

  if (selectedError) {
    throw new Error(selectedError.message);
  }

  const selectedRecipeIds = (selectedRows ?? []).map((row) => row.recipe_id as string);
  const selectedRecipes = await fetchRecipeRows(supabase, selectedRecipeIds);

  const requestHash = await sha256(
    `${draftId}|${inventorySnapshotIdOverride ?? "none"}|${draftRow.updated_at}|${selectedRecipeIds.join(",")}`
  );

  const preset = Array.isArray(draftRow.presets) ? draftRow.presets[0] : draftRow.presets;
  const baselineItems = (preset?.preset_baseline_items ?? []).map((item: { item_name: string }) => item.item_name);
  const inventoryItems = await fetchInventoryItems(supabase, inventorySnapshotIdOverride);
  const candidateRanks = await fetchCandidateRanks({
    supabase,
    presetName: preset.name,
    cuisines: preset.cuisines ?? [],
    dietaryTags: preset.dietary_tags ?? [],
    goalTags: preset.goal_tags ?? [],
    baselineItems,
    inventoryItems,
    selectedRecipeIds,
    selectedRecipes,
    targetRecipeCount: draftRow.target_recipe_count
  });
  const candidateRecipeIds = candidateRanks.map((row) => row.recipe_id);
  const candidateRecipes = await fetchRecipeRows(supabase, candidateRecipeIds);

  return {
    ownerId,
    draftId,
    presetId: preset.id,
    presetName: preset.name,
    horizonDays: preset.horizon_days,
    targetRecipeCount: draftRow.target_recipe_count,
    eaterCount: preset.eater_count,
    baselineItems,
    cuisines: preset.cuisines ?? [],
    dietaryTags: preset.dietary_tags ?? [],
    goalTags: preset.goal_tags ?? [],
    inventorySnapshotId: inventorySnapshotIdOverride,
    inventoryItems,
    selectedRecipes,
    candidateRanks,
    candidateRecipes,
    requestHash
  };
}

function estimateMealUses(recipe: RecipeRow, eaterCount: number) {
  const servings = recipe.servings_default ?? eaterCount;
  const repeatLimit = recipe.max_repeat_uses ?? 1;
  return Math.max(1, Math.min(repeatLimit, Math.round(servings / Math.max(eaterCount, 1))));
}

function buildCompletionInput(context: DraftContext) {
  const inventoryNames = context.inventoryItems.map((item) => item.display_name);
  const inventoryIds = new Set(
    context.inventoryItems
      .map((item) => item.normalized_ingredient_id)
      .filter((value): value is string => Boolean(value))
  );
  const selectedIds = new Set(
    context.selectedRecipes.flatMap((recipe) =>
      recipe.recipe_ingredients
        .map((ingredient) => ingredient.normalized_ingredient_id)
        .filter((value): value is string => Boolean(value))
    )
  );
  const candidateRankLookup = new Map(context.candidateRanks.map((candidate) => [candidate.recipe_id, candidate]));

  return {
    preset: {
      name: context.presetName,
      horizon_days: context.horizonDays,
      target_recipe_count: context.targetRecipeCount,
      eater_count: context.eaterCount,
      cuisines: context.cuisines,
      dietary_tags: context.dietaryTags,
      goal_tags: context.goalTags,
      baseline_items: context.baselineItems
    },
    inventory: inventoryNames,
    selected_recipes: context.selectedRecipes.map((recipe) => ({
      id: recipe.id,
      title: recipe.title,
      source_category: recipe.source_category,
      source_area: recipe.source_area,
      meal_role: recipe.meal_role,
      dietary_tags: recipe.dietary_tags ?? [],
      dish_type_tags: recipe.dish_type_tags ?? [],
      goal_tags: recipe.goal_tags ?? [],
      estimated_meal_uses: estimateMealUses(recipe, context.eaterCount),
      ingredients: recipe.recipe_ingredients.map((ingredient) => ({
        ingredient_id: ingredient.normalized_ingredient_id,
        name: ingredient.normalized_ingredients?.display_name ?? ingredient.raw_text,
        quantity: formatAmount(
          ingredient.normalized_quantity_base ?? ingredient.quantity_value,
          ingredient.normalized_base_unit ?? ingredient.quantity_unit,
          ingredient.raw_text
        )
      }))
    })),
    candidate_recipes: context.candidateRecipes.map((recipe) => {
      const rank = candidateRankLookup.get(recipe.id);
      const ingredientIds = recipe.recipe_ingredients
        .map((ingredient) => ingredient.normalized_ingredient_id)
        .filter((value): value is string => Boolean(value));
      const overlapCount = ingredientIds.filter((id) => selectedIds.has(id)).length;
      const inventoryOverlapCount = ingredientIds.filter((id) => inventoryIds.has(id)).length;
      const requiredCount = recipe.recipe_ingredients.filter((ingredient) => {
        const name = (ingredient.normalized_ingredients?.display_name ?? ingredient.raw_text).toLowerCase();
        const isBaseline = context.baselineItems.some((item) => item.toLowerCase() === name);
        const inDraft = ingredient.normalized_ingredient_id ? selectedIds.has(ingredient.normalized_ingredient_id) : false;
        const inInventory = ingredient.normalized_ingredient_id ? inventoryIds.has(ingredient.normalized_ingredient_id) : false;
        return !isBaseline && !inDraft && !inInventory;
      }).length;

      return {
        id: recipe.id,
        title: recipe.title,
        meal_role: recipe.meal_role,
        source_category: recipe.source_category,
        source_area: recipe.source_area,
        estimated_meal_uses: estimateMealUses(recipe, context.eaterCount),
        summary: recipe.summary,
        fit_summary: rank?.fit_summary ?? recipe.summary ?? "Fits the current draft while keeping the grocery base tight.",
        cuisine_tags: recipe.cuisine_tags ?? [],
        dietary_tags: recipe.dietary_tags ?? [],
        dish_type_tags: recipe.dish_type_tags ?? [],
        goal_tags: recipe.goal_tags ?? [],
        overlap_count: rank?.ingredient_overlap_count ?? overlapCount,
        inventory_overlap_count: rank?.inventory_overlap_count ?? inventoryOverlapCount,
        new_items_count: rank?.new_items_count ?? requiredCount,
        complementary_variety_score: rank?.complementary_variety_score ?? 0,
        package_fit_score: rank?.package_fit_score ?? 0,
        compatibility_score: rank?.compatibility_score ?? 0,
        reasons: rank?.reason_json ?? [],
        ingredients: recipe.recipe_ingredients.map((ingredient) => ({
          ingredient_id: ingredient.normalized_ingredient_id,
          name: ingredient.normalized_ingredients?.display_name ?? ingredient.raw_text,
          quantity: formatAmount(
            ingredient.normalized_quantity_base ?? ingredient.quantity_value,
            ingredient.normalized_base_unit ?? ingredient.quantity_unit,
            ingredient.raw_text
          )
        }))
      };
    })
  };
}

function pickFinalRecipes(context: DraftContext, model: CompletionModelResponse) {
  const slotsRemaining = Math.max(0, context.targetRecipeCount - context.selectedRecipes.length);
  const candidateLookup = new Map(context.candidateRecipes.map((recipe) => [recipe.id, recipe]));
  const addedRecipeIds = model.added_recipe_ids.filter((recipeId) => candidateLookup.has(recipeId)).slice(0, slotsRemaining);

  for (const candidate of context.candidateRecipes) {
    if (addedRecipeIds.length >= slotsRemaining) {
      break;
    }

    if (!addedRecipeIds.includes(candidate.id)) {
      addedRecipeIds.push(candidate.id);
    }
  }

  const allRecipes = [...context.selectedRecipes, ...addedRecipeIds.map((recipeId) => candidateLookup.get(recipeId)!)];
  return { addedRecipeIds, allRecipes };
}

function buildGroceryRows(
  context: DraftContext,
  recipes: RecipeRow[],
  skuRows: SkuRow[]
) {
  const baselineSet = lowerSet(context.baselineItems);
  const pantryByIngredient = new Map<string, number>();
  for (const item of context.inventoryItems) {
    if (item.normalized_ingredient_id) {
      pantryByIngredient.set(
        item.normalized_ingredient_id,
        (pantryByIngredient.get(item.normalized_ingredient_id) ?? 0) + (item.normalized_quantity_base ?? 0)
      );
    }
  }

  const skuByIngredient = new Map<string, SkuRow>();
  for (const sku of skuRows) {
    const current = skuByIngredient.get(sku.normalized_ingredient_id);
    if (!current || (sku.last_known_price_cents ?? 999999) < (current.last_known_price_cents ?? 999999)) {
      skuByIngredient.set(sku.normalized_ingredient_id, sku);
    }
  }

  const grouped = new Map<
    string,
    {
      ingredientId: string | null;
      displayName: string;
      totalQuantity: number;
      unit: string | null;
      baseline: boolean;
    }
  >();

  for (const recipe of recipes) {
    for (const ingredient of recipe.recipe_ingredients) {
      const displayName = ingredient.normalized_ingredients?.display_name ?? ingredient.raw_text;
      const key = ingredient.normalized_ingredient_id ?? displayName.toLowerCase();
      const current = grouped.get(key);
      const baseline = baselineSet.has(displayName.toLowerCase());
      grouped.set(key, {
        ingredientId: ingredient.normalized_ingredient_id,
        displayName,
        totalQuantity:
          (current?.totalQuantity ?? 0) +
          (ingredient.normalized_quantity_base ?? ingredient.quantity_value ?? 1),
        unit: ingredient.normalized_base_unit ?? ingredient.quantity_unit ?? current?.unit ?? null,
        baseline: current?.baseline ?? baseline
      });
    }
  }

  let estimatedTotalCostCents = 0;
  const groceryItems = [...grouped.values()].map((group, index) => {
    const pantryQuantity = group.ingredientId ? pantryByIngredient.get(group.ingredientId) ?? 0 : 0;
    const remainingQuantity = Math.max(0, group.totalQuantity - pantryQuantity);
    const sku = group.ingredientId ? skuByIngredient.get(group.ingredientId) ?? null : null;
    const packageSize = sku?.package_quantity_base ?? 0;
    const packageCount =
      group.baseline || remainingQuantity <= 0
        ? 0
        : packageSize > 0
          ? Math.max(1, Math.ceil(remainingQuantity / packageSize))
          : 1;

    estimatedTotalCostCents += packageCount * (sku?.last_known_price_cents ?? 0);

    return {
      id: `g-${index + 1}`,
      ingredientId: group.ingredientId,
      skuId: sku?.id ?? null,
      displayName: group.displayName,
      quantityDisplay:
        group.baseline || remainingQuantity <= 0
          ? "Covered by baseline or current ingredients"
          : sku
            ? `${packageCount} x ${sku.sku_name}`
            : formatAmount(remainingQuantity, group.unit, "1 unit"),
      aisleLabel: sku?.aisle_label ?? "General Grocery",
      tempZone: sku?.temp_zone ?? "ambient",
      itemState: group.baseline || remainingQuantity <= 0 ? "verified_owned" : "to_buy",
      purchaseRequired: !(group.baseline || remainingQuantity <= 0),
      notes:
        sku && packageCount > 0
          ? `Estimated from ${formatAmount(remainingQuantity, group.unit, group.displayName)} across the finalized recipe set.`
          : group.baseline
            ? "Covered by your kitchen baseline."
            : remainingQuantity <= 0
              ? "Covered by your current ingredient snapshot."
              : "Quantity estimated from the finalized recipe set."
    };
  });

  return {
    estimatedTotalCostCents,
    groceryItems
  };
}

async function persistCompletion(
  supabase: ReturnType<typeof createServiceClient>,
  context: DraftContext,
  requestId: string,
  model: CompletionModelResponse
) {
  const { addedRecipeIds, allRecipes } = pickFinalRecipes(context, model);
  const recipeLookup = new Map(allRecipes.map((recipe) => [recipe.id, recipe]));
  const skuRows = await fetchSkuRows(supabase, allRecipes);
  const grocery = buildGroceryRows(context, allRecipes, skuRows);
  const summaryLookup = new Map(model.recipe_summaries.map((item) => [item.recipe_id, item]));
  const planReuseScore = clamp(model.reuse_score ?? 0.72, 0, 1);

  const { data: existingPlan } = await supabase
    .schema("planner")
    .from("finished_plans")
    .select("id")
    .eq("completion_request_id", requestId)
    .maybeSingle();

  if (existingPlan?.id) {
    return existingPlan.id as string;
  }

  const { data: entitlement } = await supabase
    .schema("billing")
    .from("user_entitlements")
    .select("plan, free_completed_plan_count, free_completed_plan_limit")
    .eq("owner_id", context.ownerId)
    .maybeSingle();

  if (entitlement?.plan === "free") {
    await supabase
      .schema("billing")
      .from("user_entitlements")
      .update({
        free_completed_plan_count: Math.min(
          (entitlement.free_completed_plan_count ?? 0) + 1,
          entitlement.free_completed_plan_limit ?? 1
        )
      })
      .eq("owner_id", context.ownerId);
  }

  const { data: planRow, error: planError } = await supabase
    .schema("planner")
    .from("finished_plans")
    .insert({
      owner_id: context.ownerId,
      preset_id: context.presetId,
      source_draft_id: context.draftId,
      completion_request_id: requestId,
      status: "ready",
      title: model.title || context.presetName,
      horizon_days: context.horizonDays,
      target_recipe_count: context.targetRecipeCount,
      selected_recipe_count: context.selectedRecipes.length,
      added_recipe_count: addedRecipeIds.length,
      estimated_meals_covered: model.estimated_meals_covered,
      estimated_total_cost_cents: grocery.estimatedTotalCostCents,
      reuse_score: planReuseScore,
      leftover_disclosure: model.leftovers
    })
    .select("id")
    .single();

  if (planError || !planRow) {
    throw new Error(planError?.message ?? "Unable to create finished plan");
  }

  const planId = planRow.id as string;

  for (const [index, recipe] of allRecipes.entries()) {
    const summary = summaryLookup.get(recipe.id);
    await supabase.schema("planner").from("plan_recipes").insert({
      plan_id: planId,
      recipe_id: recipe.id,
      pick_source: context.selectedRecipes.some((selected) => selected.id === recipe.id) ? "user" : "system",
      sort_order: index + 1,
      batch_multiplier: 1,
      estimated_servings: recipe.servings_default ?? context.eaterCount,
      estimated_meal_uses: summary?.estimated_meal_uses ?? estimateMealUses(recipe, context.eaterCount),
      explanation_json: {
        fit_summary: summary?.fit_summary ?? recipe.summary ?? "Included in the finalized plan.",
        reasons: summary?.reasons ?? []
      },
      leftover_tip_json: {}
    });
  }

  const validRecipeIds = new Set(allRecipes.map((recipe) => recipe.id));
  const blocks = model.blocks
    .filter((block) => validRecipeIds.has(block.recipe_id))
    .slice(0, allRecipes.length);

  if (blocks.length === 0) {
    for (const [index, recipe] of allRecipes.entries()) {
      blocks.push({
        label: `Block ${index + 1}`,
        recipe_id: recipe.id,
        meal_role: recipe.meal_role,
        explanation: "Cook in sequence and reuse shared ingredients across the plan."
      });
    }
  }

  const blockIdByRecipe = new Map<string, string>();
  for (const [index, block] of blocks.entries()) {
    const { data: blockRow, error: blockError } = await supabase
      .schema("planner")
      .from("plan_blocks")
      .insert({
        plan_id: planId,
        sort_order: index + 1,
        label: block.label,
        block_kind: "cook",
        meal_role: block.meal_role,
        recipe_id: block.recipe_id,
        explanation: block.explanation
      })
      .select("id")
      .single();

    if (blockError || !blockRow) {
      throw new Error(blockError?.message ?? "Unable to create plan block");
    }

    blockIdByRecipe.set(block.recipe_id, blockRow.id as string);
  }

  const tasks = model.tasks.length > 0
    ? model.tasks
    : [
        {
          title: "Grocery Shopping",
          details: "Pick up the package-aware grocery list before starting.",
          est_minutes: 20,
          recipe_id: null
        }
      ];

  for (const [index, task] of tasks.entries()) {
    await supabase.schema("planner").from("plan_tasks").insert({
      plan_id: planId,
      related_block_id: task.recipe_id ? blockIdByRecipe.get(task.recipe_id) ?? null : null,
      sort_order: index + 1,
      title: task.title,
      details: task.details,
      est_minutes: task.est_minutes,
      status: "pending"
    });
  }

  const { data: groceryRow, error: groceryError } = await supabase
    .schema("planner")
    .from("grocery_lists")
    .insert({
      plan_id: planId,
      estimated_total_cost_cents: grocery.estimatedTotalCostCents,
      market_accuracy_score: 0.86
    })
    .select("id")
    .single();

  if (groceryError || !groceryRow) {
    throw new Error(groceryError?.message ?? "Unable to create grocery list");
  }

  for (const item of grocery.groceryItems) {
    await supabase.schema("planner").from("grocery_list_items").insert({
      grocery_list_id: groceryRow.id,
      normalized_ingredient_id: item.ingredientId,
      sku_id: item.skuId,
      display_name: item.displayName,
      quantity_display: item.quantityDisplay,
      aisle_label: item.aisleLabel,
      temp_zone: item.tempZone,
      item_state: item.itemState,
      purchase_required: item.purchaseRequired,
      notes: item.notes
    });
  }

  for (const swap of model.swap_suggestions.filter((item) => item.note.trim())) {
    await supabase.schema("planner").from("plan_swap_suggestions").insert({
      plan_id: planId,
      ingredient_name: swap.ingredient_name,
      outgoing_recipe_id: swap.outgoing_recipe_id,
      incoming_recipe_id: swap.incoming_recipe_id,
      note: swap.note
    });
  }

  await supabase
    .schema("planner")
    .from("plan_drafts")
    .update({ status: "completed" })
    .eq("id", context.draftId);

  return planId;
}

async function buildModelCompletion(context: DraftContext) {
  const payload = buildCompletionInput(context);
  return callGeminiJson<CompletionModelResponse>({
    systemInstruction: completionPrompt,
    userPrompt: JSON.stringify(payload, null, 2),
    responseJsonSchema: completionSchema,
    thinkingLevel: "low",
    maxOutputTokens: 3072
  });
}

export async function handler(request: Request) {
  let draftId: string | null = null;
  let inventorySnapshotId: string | null = null;

  try {
    const body = await request.json();
    draftId = typeof body?.draftId === "string" ? body.draftId : null;
    inventorySnapshotId = typeof body?.inventorySnapshotId === "string" ? body.inventorySnapshotId : null;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!draftId) {
    return Response.json({ error: "draftId is required" }, { status: 400 });
  }

  let ownerId: string;
  try {
    ownerId = await requireUserId(request);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  let requestId: string | null = null;

  try {
    const context = await fetchDraftContext(supabase, draftId, ownerId, inventorySnapshotId ?? null);
    const { data: entitlement, error: entitlementError } = await supabase
      .schema("billing")
      .from("user_entitlements")
      .select("*")
      .eq("owner_id", ownerId)
      .maybeSingle();

    if (entitlementError) {
      throw new Error(entitlementError.message);
    }

    const freeCompleted = entitlement?.free_completed_plan_count ?? 0;
    const freeLimit = entitlement?.free_completed_plan_limit ?? 1;
    const hasPremium = entitlement?.plan === "premium";

    if (!hasPremium && freeCompleted >= freeLimit) {
      return Response.json({ error: "premium_required", code: "premium_required" }, { status: 402 });
    }

    const { data: existingRequest } = await supabase
      .schema("planner")
      .from("completion_requests")
      .select("id")
      .eq("draft_id", draftId)
      .eq("request_hash", context.requestHash)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingRequest?.id) {
      const { data: existingPlan } = await supabase
        .schema("planner")
        .from("finished_plans")
        .select("id")
        .eq("completion_request_id", existingRequest.id)
        .maybeSingle();

      if (existingPlan?.id) {
        return Response.json({ ok: true, requestId: existingRequest.id, planId: existingPlan.id, reused: true });
      }
    }

    const { data: requestRow, error: requestError } = await supabase
      .schema("planner")
      .from("completion_requests")
      .insert({
        draft_id: draftId,
        inventory_snapshot_id: inventorySnapshotId ?? null,
        planner_version: "edge-gemini-v1",
        request_hash: context.requestHash,
        status: "running",
        started_at: new Date().toISOString()
      })
      .select("id")
      .single();

    if (requestError || !requestRow) {
      throw new Error(requestError?.message ?? "Unable to create completion request");
    }

    requestId = String(requestRow.id);
    const model = await buildModelCompletion(context);
    const planId = await persistCompletion(supabase, context, requestId, model);

    await supabase
      .schema("planner")
      .from("completion_requests")
      .update({
        status: "completed",
        finished_at: new Date().toISOString()
      })
      .eq("id", requestId);

    return Response.json({ ok: true, requestId, planId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Plan completion failed";

    if (requestId) {
      await supabase
        .schema("planner")
        .from("completion_requests")
        .update({
          status: "failed",
          failure_reason: message,
          finished_at: new Date().toISOString()
        })
        .eq("id", requestId);
    }

    return Response.json({ error: message }, { status: 500 });
  }
}

if (import.meta.main) {
  Deno.serve(handler);
}
