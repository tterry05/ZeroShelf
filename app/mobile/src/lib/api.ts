import type {
  ArchivedPlanSummary,
  CompatibilityReason,
  FinishedPlan,
  LeftoverDisclosure,
  PlanBlock,
  PlanTask,
  PresetSummary,
  Recipe,
  RecipeIngredient,
  SwapSuggestion
} from "@zeroshelf/shared";
import { normalizeRecipeGoalTags } from "@zeroshelf/shared";

import type { AgentTraceContext } from "@/lib/agent-logger";
import { runTraceStep } from "@/lib/agent-logger";
import { defaultPreset } from "@/lib/defaults";
import { supabase } from "@/lib/supabase";

type EntitlementPlan = "free" | "premium";

export interface EntitlementState {
  ownerId: string;
  plan: EntitlementPlan;
  freeCompletedPlanCount: number;
  freeCompletedPlanLimit: number;
  premiumCurrentPeriodEnd: string | null;
}

export interface PlannerPresetState extends PresetSummary {
  id: string | null;
}

type MealTargetKey = keyof PresetSummary["mealTargets"];

export interface DraftState {
  id: string;
  status: string;
  targetRecipeCount: number;
  selectedRecipeCount: number;
  selectedRecipeIds: string[];
}

export interface InventorySnapshotState {
  id: string;
  rawInputText: string;
  parseStatus: string;
  ingredientIds: string[];
  displayNames: string[];
}

export interface CurrentPlanBundle {
  status: "ready" | "active" | "archived" | "abandoned";
  finishedPlan: FinishedPlan;
  selectedRecipes: Recipe[];
  systemRecipes: Recipe[];
  completedTaskIds: string[];
}

export interface OnboardingOptions {
  cuisines: string[];
  dietaryTags: string[];
  goalTags: string[];
}

type RecipeRow = {
  id: string;
  title: string;
  summary: string | null;
  image_url: string | null;
  cached_image_url: string | null;
  source_url: string;
  source_name: string;
  publisher_name: string | null;
  publisher_url: string | null;
  source_category: string | null;
  source_area: string | null;
  servings_default: number | null;
  prep_time_minutes: number | null;
  cook_time_minutes: number | null;
  total_time_minutes: number | null;
  meal_role: "lunch" | "dinner" | "either";
  cuisine_tags: string[] | null;
  dietary_tags: string[] | null;
  dish_type_tags: string[] | null;
  goal_tags: string[] | null;
  max_repeat_uses: number | null;
  meal_prep_score: number | null;
  quality_score: number | null;
  quality_score_source: string | null;
  source_rating_value: number | null;
  source_rating_count: number | null;
  source_rating_scale: number | null;
  hosted_content_status: "external_only" | "hosted_snapshot" | "needs_review";
  recipe_contents:
    | {
        content_status: "external_only" | "hosted_snapshot" | "needs_review";
        content_source: string;
        author_name: string | null;
        attribution_text: string | null;
        yield_text: string | null;
        time_text: string | null;
        hero_description: string | null;
        instruction_steps: unknown[] | null;
        equipment_items: string[] | null;
        storage_notes: string | null;
      }
    | Array<{
        content_status: "external_only" | "hosted_snapshot" | "needs_review";
        content_source: string;
        author_name: string | null;
        attribution_text: string | null;
        yield_text: string | null;
        time_text: string | null;
        hero_description: string | null;
        instruction_steps: unknown[] | null;
        equipment_items: string[] | null;
        storage_notes: string | null;
      }>
    | null;
  recipe_ingredients: Array<{
    normalized_ingredient_id: string | null;
    raw_text: string;
    quantity_value: number | null;
    quantity_unit: string | null;
    normalized_quantity_base: number | null;
    normalized_base_unit: string | null;
    normalized_ingredients: { display_name: string | null } | null;
  }>;
};

type RecommendationContext = {
  baselineItems: string[];
  eaterCount: number;
  inventoryIngredientIds: Set<string>;
  selectedIngredientIds: Set<string>;
};

type RecommendationRankRow = {
  recipe_id: string;
  ingredient_overlap_count: number | null;
  inventory_overlap_count: number | null;
  new_items_count: number | null;
  compatibility_score: number | null;
  fit_summary: string | null;
  reason_json: CompatibilityReason[] | null;
};

function coerceCompatibilityReasons(value: unknown): CompatibilityReason[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  return value as CompatibilityReason[];
}

type DraftRecipeRow = {
  recipe_id: string;
  selection_order: number;
};

type PlanSummaryRow = {
  id: string;
  title: string;
  status: "ready" | "active" | "archived" | "abandoned";
  estimated_meals_covered: number | null;
  estimated_total_cost_cents: number | null;
  reuse_score: number | null;
  target_recipe_count: number;
  selected_recipe_count: number;
  added_recipe_count: number;
  leftover_disclosure: Array<{
    ingredient_name?: string;
    quantity_base?: number;
    unit?: string;
    status?: "acceptable_small" | "repair_recommended";
    note?: string;
  }> | Record<string, never>;
  started_at: string | null;
  archived_at: string | null;
};

type PlanRecipeRow = {
  recipe_id: string;
  pick_source: "user" | "system" | "swap";
  sort_order: number;
  estimated_meal_uses: number | null;
};

type GroceryListRow = {
  id: string;
  estimated_total_cost_cents: number | null;
  market_accuracy_score: number | null;
};

type GroceryItemRow = {
  id: string;
  display_name: string;
  quantity_display: string;
  aisle_label: string | null;
  temp_zone: "cold" | "ambient" | null;
  item_state: "to_buy" | "owned" | "verified_owned";
  notes: string | null;
};

type PlanTaskRow = {
  id: string;
  title: string;
  details: string | null;
  est_minutes: number | null;
  status: "pending" | "completed";
  completed_at: string | null;
};

type PlanBlockRow = {
  id: string;
  label: string;
  meal_role: "lunch" | "dinner" | "either" | null;
  explanation: string | null;
  recipe_id: string | null;
};

type PlanSwapRow = {
  ingredient_name: string;
  outgoing_recipe_id: string | null;
  incoming_recipe_id: string | null;
  note: string;
};

function asArray<T>(value: T[] | null | undefined) {
  return Array.isArray(value) ? value : [];
}

function asNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function getMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

function throwIfError(error: { message: string } | null, fallback: string) {
  if (error) {
    throw new Error(error.message || fallback);
  }
}

function normalizeOptionList(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));
}

function formatQuantity(value: number | null, unit: string | null, rawText: string) {
  if (value == null || !unit) {
    return rawText;
  }

  const normalizedValue = Number.isInteger(value) ? `${value}` : value.toFixed(value < 10 ? 1 : 0);
  return `${normalizedValue} ${unit}`.trim();
}

function inferEffortLabel(level: number | null) {
  if (level == null) {
    return defaultPreset.effortLabel;
  }

  if (level <= 2) {
    return "Low";
  }

  if (level >= 4) {
    return "High";
  }

  return "Medium";
}

function inferEffortLevel(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes("low")) {
    return 2;
  }

  if (lower.includes("high")) {
    return 4;
  }

  return 3;
}

function mapPresetRow(row: any): PlannerPresetState {
  const mealTargets = row.meal_targets && typeof row.meal_targets === "object" ? row.meal_targets : defaultPreset.mealTargets;
  const householdMembers: unknown[] = Array.isArray(row.household_members)
    ? row.household_members
    : defaultPreset.householdMembers;

  return {
    id: row.id,
    name: row.name,
    horizonDays: row.horizon_days,
    targetRecipeCount: row.target_recipe_count,
    eaterCount: row.eater_count,
    appetiteProfile: row.appetite_profile,
    mealTargets: {
      breakfast: normalizeMealTarget(mealTargets.breakfast, defaultPreset.mealTargets.breakfast),
      lunch: normalizeMealTarget(mealTargets.lunch, defaultPreset.mealTargets.lunch),
      dinner: normalizeMealTarget(mealTargets.dinner, defaultPreset.mealTargets.dinner)
    },
    householdMembers: householdMembers
      .map(normalizeHouseholdMember)
      .filter((member): member is PresetSummary["householdMembers"][number] => Boolean(member)),
    cuisines: asArray<string>(row.cuisines),
    dietaryTags: asArray<string>(row.dietary_tags),
    goalTags: normalizeRecipeGoalTags(asArray<string>(row.goal_tags)),
    maxPrepMinutes: row.max_prep_minutes ?? defaultPreset.maxPrepMinutes,
    effortLabel: inferEffortLabel(row.effort_level),
    baselineItems: asArray<any>(row.preset_baseline_items).map((item) => item.item_name),
    equipment: asArray<any>(row.preset_equipment).map((item) => item.equipment_name)
  };
}

function normalizeMealTarget(value: unknown, fallback: PresetSummary["mealTargets"][MealTargetKey]) {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const rawMeals = Number(record.meals ?? fallback.meals);
  const meals = Number.isFinite(rawMeals) && rawMeals >= 0 ? rawMeals : fallback.meals;
  const rawRecipes = Number(record.recipes ?? fallback.recipes);
  const recipes = Number.isFinite(rawRecipes) && rawRecipes >= 0 ? rawRecipes : fallback.recipes;

  return {
    meals: Math.max(0, meals),
    recipes: meals <= 0 ? 0 : Math.max(1, Math.min(recipes, meals))
  };
}

function normalizeHouseholdMember(value: unknown) {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  if (!record) {
    return null;
  }

  return {
    id: typeof record.id === "string" ? record.id : `member-${Math.random().toString(36).slice(2)}`,
    label: typeof record.label === "string" ? record.label : "Household member",
    ageGroup: record.ageGroup === "teen" || record.ageGroup === "child" ? record.ageGroup : "adult",
    sex: record.sex === "female" || record.sex === "male" ? record.sex : "unspecified",
    appetiteLevel: [1, 2, 3, 4, 5].includes(Number(record.appetiteLevel)) ? (Number(record.appetiteLevel) as 1 | 2 | 3 | 4 | 5) : 3,
    targetDailyEnergyKcal: Math.max(900, Math.min(4200, Number(record.targetDailyEnergyKcal) || 2200))
  };
}

function buildReasons(params: {
  overlapCount: number;
  inventoryOverlapCount: number;
  newItemsCount: number;
  estimatedMealUses: number;
}): CompatibilityReason[] {
  const reasons: CompatibilityReason[] = [];

  if (params.inventoryOverlapCount > 0) {
    reasons.push({
      kind: "premium_inventory_use",
      title: "Uses Current Ingredients",
      body: "Pulls from ingredients you already logged so the premium pantry pass actually affects the plan."
    });
  } else if (params.overlapCount > 0) {
    reasons.push({
      kind: "ingredient_similarity",
      title: "Same Grocery Base",
      body: "Reuses ingredients already in the draft so the next recipe leans on the same grocery run."
    });
  }

  if (params.estimatedMealUses > 1) {
    reasons.push({
      kind: "meal_prep",
      title: "Meal Prep Fit",
      body: `One cook can cover about ${params.estimatedMealUses} meals, which helps you cook less often.`
    });
  }

  if (params.newItemsCount <= 3) {
    reasons.push({
      kind: "low_new_item_count",
      title: "Low New Item Count",
      body: "Adds only a small number of new ingredients, which keeps the plan easier to finish cleanly."
    });
  }

  if (reasons.length === 0) {
    reasons.push({
      kind: "low_new_item_count",
      title: "Practical Fit",
      body: "Stays within the current planning constraints without opening too many additional packages."
    });
  }

  return reasons.slice(0, 3);
}

function estimateMealUses(row: RecipeRow, eaterCount: number) {
  const servings = row.servings_default ?? 1;
  const maxRepeats = row.max_repeat_uses ?? 1;
  return Math.max(1, Math.min(maxRepeats, Math.round(servings / Math.max(eaterCount, 1))));
}

function mapRecipeRow(
  row: RecipeRow,
  context: RecommendationContext,
  overrides?: {
    fitSummary?: string;
    reasons?: CompatibilityReason[];
    newItemsCount?: number;
  }
): Recipe {
  const ingredientIds = new Set<string>();
  let inventoryOverlapCount = 0;
  let overlapCount = 0;
  const ingredients: RecipeIngredient[] = row.recipe_ingredients.map((ingredient) => {
    const ingredientName = ingredient.normalized_ingredients?.display_name ?? ingredient.raw_text;
    const normalizedId = ingredient.normalized_ingredient_id ?? null;
    const lowerName = ingredientName.toLowerCase();
    const isBaseline = context.baselineItems.some((item) => item.toLowerCase() === lowerName);
    const inInventory = normalizedId ? context.inventoryIngredientIds.has(normalizedId) : false;
    const inDraft = normalizedId ? context.selectedIngredientIds.has(normalizedId) : false;

    if (normalizedId) {
      ingredientIds.add(normalizedId);
    }

    if (inInventory) {
      inventoryOverlapCount += 1;
    }

    if (inDraft) {
      overlapCount += 1;
    }

    const pantryStatus = isBaseline ? "baseline" : inDraft || inInventory ? "in_draft" : "required";

    return {
      name: ingredientName,
      quantity: formatQuantity(
        ingredient.normalized_quantity_base ?? ingredient.quantity_value,
        ingredient.normalized_base_unit ?? ingredient.quantity_unit,
        ingredient.raw_text
      ),
      pantryStatus
    };
  });

  const estimatedMealUses = estimateMealUses(row, context.eaterCount);
  const newItemsCount =
    overrides?.newItemsCount ??
    ingredients.filter((ingredient) => ingredient.pantryStatus === "required").length;
  const reasons =
    overrides?.reasons ??
    buildReasons({
      overlapCount,
      inventoryOverlapCount,
      newItemsCount,
      estimatedMealUses
    });

  const content = getRecipeContentRow(row);

  return {
    id: row.id,
    title: row.title,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    publisherName: row.publisher_name ?? row.source_name,
    publisherUrl: row.publisher_url ?? row.source_url,
    sourceCategory: row.source_category,
    sourceArea: row.source_area,
    imageUrl:
      row.cached_image_url ??
      row.image_url ??
      "https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1200&q=80",
    prepTimeMinutes: row.total_time_minutes ?? (row.prep_time_minutes ?? 0) + (row.cook_time_minutes ?? 0),
    servings: row.servings_default ?? context.eaterCount,
    mealRole: row.meal_role,
    cuisines: asArray<string>(row.cuisine_tags),
    dishTypes: asArray<string>(row.dish_type_tags),
    goalTags: normalizeRecipeGoalTags(asArray<string>(row.goal_tags)),
    newItemsCount,
    estimatedMealUses,
    fitSummary:
      overrides?.fitSummary ??
      row.summary ??
      (reasons[0]?.body ?? "Fits the current draft without creating an avoidable amount of leftover ingredients."),
    reasons,
    ingredients,
    quality: {
      score: row.quality_score ?? null,
      scoreSource: row.quality_score_source ?? null,
      ratingValue: row.source_rating_value ?? null,
      ratingCount: row.source_rating_count ?? null,
      ratingScale: row.source_rating_scale ?? null
    },
    content: {
      status: content?.content_status ?? row.hosted_content_status,
      contentSource: content?.content_source ?? null,
      authorName: content?.author_name ?? null,
      attributionText: content?.attribution_text ?? null,
      yieldText: content?.yield_text ?? null,
      timeText: content?.time_text ?? null,
      heroDescription: content?.hero_description ?? null,
      equipment: asArray<string>(content?.equipment_items),
      instructions: parseInstructionSteps(content?.instruction_steps),
      storageNotes: content?.storage_notes ?? null
    }
  };
}

async function fetchRecipeRowsByIds(recipeIds: string[]) {
  if (recipeIds.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .schema("catalog")
    .from("recipes")
    .select(
      `
      id,
      title,
      summary,
      image_url,
      cached_image_url,
      source_url,
      source_name,
      publisher_name,
      publisher_url,
      source_category,
      source_area,
      servings_default,
      prep_time_minutes,
      cook_time_minutes,
      total_time_minutes,
      meal_role,
      cuisine_tags,
      dietary_tags,
      dish_type_tags,
      goal_tags,
      max_repeat_uses,
      meal_prep_score,
      quality_score,
      quality_score_source,
      source_rating_value,
      source_rating_count,
      source_rating_scale,
      hosted_content_status,
      recipe_contents(
        content_status,
        content_source,
        author_name,
        attribution_text,
        yield_text,
        time_text,
        hero_description,
        instruction_steps,
        equipment_items,
        storage_notes
      ),
      recipe_ingredients(
        normalized_ingredient_id,
        raw_text,
        quantity_value,
        quantity_unit,
        normalized_quantity_base,
        normalized_base_unit,
        normalized_ingredients(display_name)
      )
    `
    )
    .in("id", recipeIds)
    .returns<RecipeRow[]>();

  throwIfError(error, "Unable to load recipe data");

  const order = new Map(recipeIds.map((id, index) => [id, index]));
  return asArray<RecipeRow>(data).sort((left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0));
}

function buildRecommendationContext(
  preset: PlannerPresetState,
  inventorySnapshot: InventorySnapshotState | null,
  selectedRows: RecipeRow[]
): RecommendationContext {
  const selectedIngredientIds = new Set<string>();
  for (const row of selectedRows) {
    for (const ingredient of row.recipe_ingredients) {
      if (ingredient.normalized_ingredient_id) {
        selectedIngredientIds.add(ingredient.normalized_ingredient_id);
      }
    }
  }

  return {
    baselineItems: preset.baselineItems,
    eaterCount: preset.eaterCount,
    inventoryIngredientIds: new Set(inventorySnapshot?.ingredientIds ?? []),
    selectedIngredientIds
  };
}

function uniqueText(values: Array<string | null | undefined>) {
  return [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))];
}

function getRecipeContentRow(row: RecipeRow) {
  if (Array.isArray(row.recipe_contents)) {
    return row.recipe_contents[0] ?? null;
  }

  return row.recipe_contents ?? null;
}

function parseInstructionSteps(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item, index) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const record = item as Record<string, unknown>;
      const text = asString(record.text) ?? asString(record.instruction) ?? asString(record.body);
      if (!text) {
        return null;
      }

      return {
        stepNumber: Math.max(1, Math.trunc(asNumber(record.step_number) ?? asNumber(record.stepNumber) ?? index + 1)),
        text,
        detail: asString(record.detail),
        durationText: asString(record.duration_text) ?? asString(record.duration),
        temperatureText: asString(record.temperature_text) ?? asString(record.temperature)
      };
    })
    .filter((step): step is NonNullable<typeof step> => Boolean(step));
}

function buildIngredientSearchText(
  selectedRows: RecipeRow[],
  inventorySnapshot: InventorySnapshotState | null,
  styleFallback: string
) {
  const ingredientTerms = uniqueText([
    ...selectedRows.flatMap((row) =>
      row.recipe_ingredients.map((ingredient) => ingredient.normalized_ingredients?.display_name ?? ingredient.raw_text)
    ),
    ...(inventorySnapshot?.displayNames ?? [])
  ]);

  return ingredientTerms.length > 0 ? ingredientTerms.join(", ") : styleFallback;
}

function buildStyleSearchText(selectedRows: RecipeRow[], preset: PlannerPresetState) {
  return uniqueText([
    preset.name,
    ...preset.cuisines,
    ...preset.goalTags,
    ...preset.dietaryTags,
    ...selectedRows.map((row) => row.title),
    ...selectedRows.flatMap((row) => row.dish_type_tags ?? []),
    ...selectedRows.flatMap((row) => row.goal_tags ?? []),
    ...selectedRows.flatMap((row) => row.cuisine_tags ?? [])
  ]).join(", ");
}

async function fetchRankedRecommendationRows(
  draft: DraftState,
  preset: PlannerPresetState,
  inventorySnapshot: InventorySnapshotState | null,
  selectedRows: RecipeRow[]
) {
  const styleQuery = buildStyleSearchText(selectedRows, preset);
  const ingredientQuery = buildIngredientSearchText(selectedRows, inventorySnapshot, styleQuery);

  const [ingredientEmbeddingResult, styleEmbeddingResult] = await Promise.all([
    supabase.functions.invoke("query-embedding", {
      body: { query: ingredientQuery }
    }),
    supabase.functions.invoke("query-embedding", {
      body: { query: styleQuery }
    })
  ]);

  if (ingredientEmbeddingResult.error) {
    throw new Error(ingredientEmbeddingResult.error.message);
  }

  if (styleEmbeddingResult.error) {
    throw new Error(styleEmbeddingResult.error.message);
  }

  const ingredientEmbedding = ingredientEmbeddingResult.data?.embedding;
  const styleEmbedding = styleEmbeddingResult.data?.embedding;
  if (!Array.isArray(ingredientEmbedding) || ingredientEmbedding.length === 0) {
    return [] as RecommendationRankRow[];
  }

  if (!Array.isArray(styleEmbedding) || styleEmbedding.length === 0) {
    return [] as RecommendationRankRow[];
  }

  const { data, error } = await supabase.rpc("rank_recipe_candidates", {
    p_ingredient_query_embedding: ingredientEmbedding as unknown as string,
    p_style_query_embedding: styleEmbedding as unknown as string,
    p_selected_recipe_ids: draft.selectedRecipeIds,
    p_inventory_ingredient_ids: inventorySnapshot?.ingredientIds ?? [],
    p_baseline_items: preset.baselineItems,
    p_cuisine_tags: preset.cuisines,
    p_goal_tags: preset.goalTags,
    p_match_count: 8
  });

  throwIfError(error, "Unable to rank recommendation candidates");
  return asArray<any>(data).map((row) => ({
    ...row,
    reason_json: coerceCompatibilityReasons(row.reason_json)
  })) as RecommendationRankRow[];
}

export async function ensureUserEntitlement(trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "ensure_user_entitlement",
      source: "api.rpc",
      stage: "entitlement",
      trace
    },
    async () => {
      const { data, error } = await supabase.rpc("ensure_user_entitlement");
      throwIfError(error, "Unable to initialize account entitlement");

      const row = data as any;
      return {
        ownerId: row.owner_id,
        plan: row.plan,
        freeCompletedPlanCount: row.free_completed_plan_count,
        freeCompletedPlanLimit: row.free_completed_plan_limit,
        premiumCurrentPeriodEnd: row.premium_current_period_end
      } satisfies EntitlementState;
    }
  );
}

export async function fetchOnboardingOptions(trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "fetch_onboarding_options",
      source: "api.rpc",
      stage: "onboarding",
      trace
    },
    async () => {
      const { data, error } = await supabase.rpc("get_onboarding_options").maybeSingle();
      throwIfError(error, "Unable to load onboarding options");

      return {
        cuisines: normalizeOptionList((data as any)?.cuisine_options),
        dietaryTags: normalizeOptionList((data as any)?.dietary_options),
        goalTags: normalizeOptionList((data as any)?.goal_tag_options)
      } satisfies OnboardingOptions;
    }
  );
}

export async function fetchLatestPreset(trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "fetch_latest_preset",
      source: "api.query",
      stage: "preset",
      trace
    },
    async () => {
      const { data, error } = await supabase
        .schema("planner")
        .from("presets")
        .select(
          `
          id,
          name,
          horizon_days,
          target_recipe_count,
          eater_count,
          appetite_profile,
          meal_targets,
          household_members,
          cuisines,
          dietary_tags,
          goal_tags,
          max_prep_minutes,
          effort_level,
          preset_baseline_items(item_name),
          preset_equipment(equipment_name)
        `
        )
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      throwIfError(error, "Unable to load preset");
      return data ? mapPresetRow(data) : null;
    }
  );
}

export async function savePreset(preset: PlannerPresetState, trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "save_preset",
      payload: {
        cuisinesCount: preset.cuisines.length,
        dietaryTagCount: preset.dietaryTags.length,
        eaterCount: preset.eaterCount,
        equipmentCount: preset.equipment.length,
        goalTagCount: preset.goalTags.length,
        presetId: preset.id,
        targetRecipeCount: preset.targetRecipeCount
      },
      source: "api.rpc",
      stage: "preset",
      trace
    },
    async () => {
      const { data, error } = await supabase
        .rpc("upsert_current_preset", {
          p_preset_id: preset.id as string,
          p_name: preset.name,
          p_horizon_days: preset.horizonDays,
          p_target_recipe_count: preset.targetRecipeCount,
          p_eater_count: Math.max(1, preset.householdMembers.length || preset.eaterCount),
          p_appetite_profile: preset.appetiteProfile,
          p_meal_targets: preset.mealTargets,
          p_household_members: preset.householdMembers,
          p_cuisines: preset.cuisines,
          p_dietary_tags: preset.dietaryTags,
          p_goal_tags: preset.goalTags,
          p_excluded_tags: [],
          p_max_prep_minutes: preset.maxPrepMinutes,
          p_effort_level: inferEffortLevel(preset.effortLabel),
          p_baseline_items: preset.baselineItems,
          p_equipment: preset.equipment
        })
        .returns<{ preset_id: string; draft_id: string }>()
        .single();

      throwIfError(error, "Unable to save preset");
      if (!data) {
        throw new Error("Unable to save preset");
      }

      const payload = data as { preset_id: string; draft_id: string };
      return {
        presetId: payload.preset_id,
        draftId: payload.draft_id
      };
    }
  );
}

export async function ensureActiveDraft(presetId: string, targetRecipeCount: number, trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "ensure_active_draft",
      payload: {
        presetId,
        targetRecipeCount
      },
      source: "api.rpc",
      stage: "draft",
      trace
    },
    async () => {
      const { data, error } = await supabase.rpc("ensure_active_draft", {
        p_preset_id: presetId,
        p_target_recipe_count: targetRecipeCount
      });

      throwIfError(error, "Unable to initialize active draft");
      return String(data);
    }
  );
}

export async function fetchDraft(draftId: string, trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "fetch_draft",
      payload: {
        draftId
      },
      source: "api.query",
      stage: "draft",
      trace
    },
    async () => {
      const { data: draftRow, error: draftError } = await supabase
        .schema("planner")
        .from("plan_drafts")
        .select("id, status, target_recipe_count, selected_recipe_count")
        .eq("id", draftId)
        .maybeSingle();

      throwIfError(draftError, "Unable to load active draft");

      if (!draftRow) {
        return null;
      }

      const { data: selectedRows, error: selectedError } = await supabase
        .schema("planner")
        .from("plan_draft_recipes")
        .select("recipe_id, selection_order")
        .eq("draft_id", draftId)
        .order("selection_order", { ascending: true })
        .returns<DraftRecipeRow[]>();

      throwIfError(selectedError, "Unable to load draft recipes");

      return {
        id: draftRow.id,
        status: draftRow.status,
        targetRecipeCount: draftRow.target_recipe_count,
        selectedRecipeCount: draftRow.selected_recipe_count,
        selectedRecipeIds: asArray(selectedRows).map((row) => row.recipe_id)
      } satisfies DraftState;
    }
  );
}

export async function addRecipeToDraft(draftId: string, recipeId: string, selectionOrder: number) {
  const { error } = await supabase.schema("planner").from("plan_draft_recipes").insert({
    draft_id: draftId,
    recipe_id: recipeId,
    selection_order: selectionOrder,
    pick_source: "user",
    is_locked: true
  });

  throwIfError(error, "Unable to add recipe to draft");
}

export async function removeRecipeFromDraft(draftId: string, recipeId: string) {
  const { error } = await supabase
    .schema("planner")
    .from("plan_draft_recipes")
    .delete()
    .eq("draft_id", draftId)
    .eq("recipe_id", recipeId);

  throwIfError(error, "Unable to remove recipe from draft");
}

export async function fetchLatestInventorySnapshot(trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "fetch_latest_inventory_snapshot",
      source: "api.query",
      stage: "inventory",
      trace
    },
    async () => {
      let query = supabase
        .schema("planner")
        .from("inventory_snapshots")
        .select("id, raw_input_text, parse_status")
        .eq("parse_status", "completed")
        .order("created_at", { ascending: false })
        .limit(1);

      const { data: snapshotRow, error: snapshotError } = await query.maybeSingle();
      throwIfError(snapshotError, "Unable to load inventory snapshot");

      if (!snapshotRow) {
        return null;
      }

      const { data: itemRows, error: itemsError } = await supabase
        .schema("planner")
        .from("inventory_items")
        .select("normalized_ingredient_id, display_name")
        .eq("snapshot_id", snapshotRow.id);

      throwIfError(itemsError, "Unable to load inventory items");

      return {
        id: snapshotRow.id,
        rawInputText: snapshotRow.raw_input_text,
        parseStatus: snapshotRow.parse_status,
        ingredientIds: asArray<any>(itemRows)
          .map((row) => row.normalized_ingredient_id as string | null)
          .filter((value): value is string => Boolean(value)),
        displayNames: asArray<any>(itemRows).map((row) => row.display_name as string)
      } satisfies InventorySnapshotState;
    }
  );
}

type InventoryAttachmentPayload = {
  base64: string;
  kind: "image" | "video";
  mimeType: string;
  name: string | null;
  uri: string;
};

export async function parseInventory(
  input: {
    attachment?: InventoryAttachmentPayload | null;
    rawText: string;
  },
  trace?: AgentTraceContext
) {
  return runTraceStep(
    {
      eventName: "parse_inventory",
      payload: {
        hasAttachment: Boolean(input.attachment),
        rawTextLength: input.rawText.length
      },
      source: "api.function",
      stage: "inventory",
      trace
    },
    async () => {
      const { data, error } = await supabase.functions.invoke("parse-inventory", {
        body: {
          attachment: input.attachment ?? null,
          rawText: input.rawText
        }
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      return data as { ok: boolean; snapshotId: string; itemCount: number };
    }
  );
}

export async function fetchDraftRecipes(
  draft: DraftState,
  preset: PlannerPresetState,
  inventorySnapshot: InventorySnapshotState | null
) {
  const selectedRows = await fetchRecipeRowsByIds(draft.selectedRecipeIds);
  const context = buildRecommendationContext(preset, inventorySnapshot, selectedRows);
  return selectedRows.map((row) =>
    mapRecipeRow(row, context, {
      fitSummary: row.summary ?? "Locked recipe pick from your current draft."
    })
  );
}

export async function fetchRecipeById(
  recipeId: string,
  preset: PlannerPresetState,
  selectedRecipes: Recipe[],
  inventorySnapshot: InventorySnapshotState | null,
  recommendationMap: Map<string, Recipe>
) {
  const [row] = await fetchRecipeRowsByIds([recipeId]);
  if (!row) {
    return null;
  }

  const selectedRows = await fetchRecipeRowsByIds(selectedRecipes.map((recipe) => recipe.id));
  const context = buildRecommendationContext(preset, inventorySnapshot, selectedRows);
  const recommendedRecipe = recommendationMap.get(recipeId);

  return mapRecipeRow(row, context, {
    fitSummary: recommendedRecipe?.fitSummary ?? row.summary ?? undefined,
    reasons: recommendedRecipe?.reasons,
    newItemsCount: recommendedRecipe?.newItemsCount
  });
}

export async function fetchRecommendations(
  draft: DraftState,
  preset: PlannerPresetState,
  inventorySnapshot: InventorySnapshotState | null,
  _selectedRecipes: Recipe[],
  trace?: AgentTraceContext
) {
  return runTraceStep(
    {
      eventName: "fetch_recommendations",
      payload: {
        draftId: draft.id,
        inventorySnapshotId: inventorySnapshot?.id ?? null,
        selectedRecipeCount: draft.selectedRecipeIds.length
      },
      source: "api.composite",
      stage: "recommendations",
      trace
    },
    async () => {
      const selectedRows = await fetchRecipeRowsByIds(draft.selectedRecipeIds);
      const context = buildRecommendationContext(preset, inventorySnapshot, selectedRows);
      const rankedRows = await fetchRankedRecommendationRows(draft, preset, inventorySnapshot, selectedRows);
      const recipeRows = await fetchRecipeRowsByIds(rankedRows.map((row) => row.recipe_id));
      const rankLookup = new Map(rankedRows.map((row) => [row.recipe_id, row]));

      return recipeRows.map((row) => {
        const rank = rankLookup.get(row.id);
        const reasons = rank?.reason_json && rank.reason_json.length > 0
          ? rank.reason_json
          : buildReasons({
              overlapCount: rank?.ingredient_overlap_count ?? 0,
              inventoryOverlapCount: rank?.inventory_overlap_count ?? 0,
              newItemsCount: rank?.new_items_count ?? 0,
              estimatedMealUses: estimateMealUses(row, preset.eaterCount)
            });

        return mapRecipeRow(row, context, {
          reasons,
          newItemsCount: rank?.new_items_count ?? undefined,
          fitSummary:
            rank?.fit_summary ??
            row.summary ??
            reasons[0]?.body ??
            "Fits the current recipe draft and keeps the grocery set from drifting into waste-heavy territory."
        });
      });
    }
  );
}

export async function requestPlanCompletion(
  draftId: string,
  inventorySnapshotId?: string | null,
  trace?: AgentTraceContext
) {
  return runTraceStep(
    {
      eventName: "request_plan_completion",
      payload: {
        draftId,
        inventorySnapshotId: inventorySnapshotId ?? null
      },
      source: "api.function",
      stage: "plan_completion",
      trace
    },
    async () => {
      const { data, error } = await supabase.functions.invoke("request-plan-completion", {
        body: {
          draftId,
          inventorySnapshotId: inventorySnapshotId ?? null
        }
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data?.error) {
        const nextError = new Error(data.error);
        (nextError as Error & { code?: string }).code = data.code;
        throw nextError;
      }

      return data as { ok: boolean; requestId: string; planId: string; reused?: boolean };
    }
  );
}

export async function fetchCurrentPlan(
  preset: PlannerPresetState,
  inventorySnapshot: InventorySnapshotState | null,
  trace?: AgentTraceContext
) {
  return runTraceStep(
    {
      eventName: "fetch_current_plan",
      payload: {
        inventorySnapshotId: inventorySnapshot?.id ?? null,
        presetId: preset.id
      },
      source: "api.composite",
      stage: "plan",
      trace
    },
    async () => {
      const { data: planRows, error: planError } = await supabase
    .schema("planner")
    .from("finished_plans")
    .select(
      `
      id,
      title,
      status,
      estimated_meals_covered,
      estimated_total_cost_cents,
      reuse_score,
      target_recipe_count,
      selected_recipe_count,
      added_recipe_count,
      leftover_disclosure,
      started_at,
      archived_at
    `
    )
    .in("status", ["ready", "active"])
    .order("created_at", { ascending: false })
    .limit(5)
    .returns<PlanSummaryRow[]>();

      throwIfError(planError, "Unable to load plan summary");

  const candidates = asArray(planRows);
  const planRow = candidates.find((row) => row.status === "active") ?? candidates[0];
  if (!planRow) {
    return null;
  }

  const [{ data: planRecipeRows, error: planRecipesError }, { data: taskRows, error: taskError }, { data: blockRows, error: blockError }, { data: swapRows, error: swapError }] =
    await Promise.all([
      supabase
        .schema("planner")
        .from("plan_recipes")
        .select("recipe_id, pick_source, sort_order, estimated_meal_uses")
        .eq("plan_id", planRow.id)
        .order("sort_order", { ascending: true })
        .returns<PlanRecipeRow[]>(),
      supabase
        .schema("planner")
        .from("plan_tasks")
        .select("id, title, details, est_minutes, status, completed_at")
        .eq("plan_id", planRow.id)
        .order("sort_order", { ascending: true })
        .returns<PlanTaskRow[]>(),
      supabase
        .schema("planner")
        .from("plan_blocks")
        .select("id, label, meal_role, explanation, recipe_id")
        .eq("plan_id", planRow.id)
        .order("sort_order", { ascending: true })
        .returns<PlanBlockRow[]>(),
      supabase
        .schema("planner")
        .from("plan_swap_suggestions")
        .select("ingredient_name, outgoing_recipe_id, incoming_recipe_id, note")
        .eq("plan_id", planRow.id)
        .returns<PlanSwapRow[]>()
    ]);

  throwIfError(planRecipesError, "Unable to load plan recipes");
  throwIfError(taskError, "Unable to load plan tasks");
  throwIfError(blockError, "Unable to load plan blocks");
  throwIfError(swapError, "Unable to load plan swap suggestions");

  const planRecipeList = asArray(planRecipeRows);
  const planRecipeIds = planRecipeList.map((row) => row.recipe_id);
  const recipeRows = await fetchRecipeRowsByIds(planRecipeIds);
  const recipeLookup = new Map(recipeRows.map((row) => [row.id, row]));
  const draftRows = recipeRows.filter((row) => planRecipeList.some((item) => item.recipe_id === row.id && item.pick_source === "user"));
  const recipeContext = buildRecommendationContext(preset, inventorySnapshot, draftRows);
  const mappedRecipes = planRecipeList.map((row) =>
    mapRecipeRow(recipeLookup.get(row.recipe_id) as RecipeRow, recipeContext, {
      fitSummary:
        row.pick_source === "user"
          ? "You locked this recipe into the plan."
          : "Added to complete the package balance around your selected recipes."
    })
  );

  const selectedRecipes = mappedRecipes.filter((_, index) => planRecipeList[index]?.pick_source === "user");
  const systemRecipes = mappedRecipes.filter((_, index) => planRecipeList[index]?.pick_source !== "user");

  const { data: groceryListRows, error: groceryListError } = await supabase
    .schema("planner")
    .from("grocery_lists")
    .select("id, estimated_total_cost_cents, market_accuracy_score")
    .eq("plan_id", planRow.id)
    .returns<GroceryListRow[]>();

  throwIfError(groceryListError, "Unable to load grocery list");
  const groceryList = asArray(groceryListRows)[0] ?? null;

  let groceryItems: GroceryItemRow[] = [];
  if (groceryList?.id) {
    const { data: groceryItemRows, error: groceryItemsError } = await supabase
      .schema("planner")
      .from("grocery_list_items")
      .select("id, display_name, quantity_display, aisle_label, temp_zone, item_state, notes")
      .eq("grocery_list_id", groceryList.id)
      .order("created_at", { ascending: true })
      .returns<GroceryItemRow[]>();

    throwIfError(groceryItemsError, "Unable to load grocery items");
    groceryItems = asArray(groceryItemRows);
  }

  const recipeTitleLookup = new Map(mappedRecipes.map((recipe) => [recipe.id, recipe.title]));
  const blocks: PlanBlock[] = asArray(blockRows).map((block) => ({
    id: block.id,
    label: block.label,
    mealRole: block.meal_role ?? "either",
    recipeTitle: block.recipe_id ? recipeTitleLookup.get(block.recipe_id) ?? "Recipe" : "Recipe",
    explanation: block.explanation ?? undefined
  }));

  const tasks: PlanTask[] = asArray(taskRows).map((task) => ({
    id: task.id,
    title: task.title,
    detail: task.details ?? "",
    estMinutes: task.est_minutes ?? undefined
  }));

  const leftovers: LeftoverDisclosure[] = Array.isArray(planRow.leftover_disclosure)
    ? planRow.leftover_disclosure.map((leftover) => ({
        ingredient: leftover.ingredient_name ?? "Ingredient",
        amount: leftover.quantity_base != null ? `${leftover.quantity_base} ${leftover.unit ?? ""}`.trim() : "small remainder",
        status: leftover.status ?? "acceptable_small",
        note: leftover.note ?? "A small remainder is expected."
      }))
    : [];

  const swapSuggestions: SwapSuggestion[] = asArray(swapRows).map((swap) => ({
    ingredient: swap.ingredient_name,
    outgoingRecipeTitle: swap.outgoing_recipe_id ? recipeTitleLookup.get(swap.outgoing_recipe_id) ?? "Current recipe" : "Current recipe",
    incomingRecipeTitle: swap.incoming_recipe_id ? recipeTitleLookup.get(swap.incoming_recipe_id) ?? "Suggested recipe" : "Suggested recipe",
    note: swap.note
  }));

      return {
        status: planRow.status,
        finishedPlan: {
          id: planRow.id,
          title: planRow.title,
          estimatedMealsCovered: planRow.estimated_meals_covered ?? 0,
          estimatedTotalCost: (groceryList?.estimated_total_cost_cents ?? planRow.estimated_total_cost_cents ?? 0) / 100,
          marketAccuracyScore: groceryList?.market_accuracy_score ?? 0.94,
          reuseScore: planRow.reuse_score ?? 0,
          selectedRecipeIds: selectedRecipes.map((recipe) => recipe.id),
          systemRecipeIds: systemRecipes.map((recipe) => recipe.id),
          blocks,
          leftovers,
          swapSuggestions,
          groceryItems: groceryItems.map((item) => ({
            id: item.id,
            name: item.display_name,
            quantity: item.quantity_display,
            aisle: item.aisle_label ?? "General Grocery",
            state: item.item_state,
            note: item.notes ?? undefined,
            tempZone: item.temp_zone ?? undefined
          })),
          tasks
        },
        selectedRecipes,
        systemRecipes,
        completedTaskIds: asArray(taskRows)
          .filter((task) => task.status === "completed" || Boolean(task.completed_at))
          .map((task) => task.id)
      } satisfies CurrentPlanBundle;
    }
  );
}

export async function startPlan(planId: string, trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "start_plan",
      payload: {
        planId
      },
      source: "api.rpc",
      stage: "plan",
      trace
    },
    async () => {
      const { error } = await supabase.rpc("start_plan", { p_plan_id: planId });
      throwIfError(error, "Unable to start plan");
    }
  );
}

export async function archivePlan(planId: string, trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "archive_plan",
      payload: {
        planId
      },
      source: "api.rpc",
      stage: "plan",
      trace
    },
    async () => {
      const { error } = await supabase.rpc("archive_plan", { p_plan_id: planId });
      throwIfError(error, "Unable to archive plan");
    }
  );
}

export async function toggleTask(taskId: string, shouldComplete: boolean, trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "toggle_task",
      payload: {
        shouldComplete,
        taskId
      },
      source: "api.query",
      stage: "plan_task",
      trace
    },
    async () => {
      const payload: { status: "pending" | "done"; completed_at: string | null } = shouldComplete
        ? { status: "done", completed_at: new Date().toISOString() }
        : { status: "pending", completed_at: null };

      const { error } = await supabase
        .schema("planner")
        .from("plan_tasks")
        .update(payload)
        .eq("id", taskId);

      throwIfError(error, "Unable to update plan task");
    }
  );
}

export async function fetchArchivedPlans(trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "fetch_archived_plans",
      source: "api.query",
      stage: "plan_archive",
      trace
    },
    async () => {
      const { data: planRows, error: planError } = await supabase
    .schema("planner")
    .from("finished_plans")
    .select("id, title, archived_at")
    .eq("status", "archived")
    .order("archived_at", { ascending: false })
    .returns<Array<{ id: string; title: string; archived_at: string | null }>>();

  throwIfError(planError, "Unable to load archived plans");
  const plans = asArray(planRows);
  if (plans.length === 0) {
    return [];
  }

  const { data: taskRows, error: taskError } = await supabase
    .schema("planner")
    .from("plan_tasks")
    .select("plan_id, status")
    .in(
      "plan_id",
      plans.map((plan) => plan.id)
    )
    .returns<Array<{ plan_id: string; status: "pending" | "completed" }>>();

  throwIfError(taskError, "Unable to load archived task counts");

  const counts = new Map<string, { total: number; completed: number }>();
  for (const row of asArray(taskRows)) {
    const current = counts.get(row.plan_id) ?? { total: 0, completed: 0 };
    current.total += 1;
    current.completed += row.status === "completed" ? 1 : 0;
    counts.set(row.plan_id, current);
  }

      return plans.map((plan) => {
        const taskCount = counts.get(plan.id) ?? { total: 0, completed: 0 };
        return {
          id: plan.id,
          title: plan.title,
          endedEarly: taskCount.completed < taskCount.total,
          completedTasks: taskCount.completed,
          totalTasks: taskCount.total,
          archivedAtLabel: plan.archived_at ? new Date(plan.archived_at).toLocaleDateString() : "Archived"
        } satisfies ArchivedPlanSummary;
      });
    }
  );
}

export async function fetchSourceReportCount(trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "fetch_source_report_count",
      source: "api.rpc",
      stage: "reporting",
      trace
    },
    async () => {
      const { data, error } = await supabase.rpc("get_source_report_count");
      throwIfError(error, "Unable to load source report count");
      return Number(data ?? 0);
    }
  );
}

export async function reportRecipeSource(recipeId: string, trace?: AgentTraceContext) {
  return runTraceStep(
    {
      eventName: "report_recipe_source",
      payload: {
        recipeId
      },
      source: "api.function",
      stage: "reporting",
      trace
    },
    async () => {
      const { data, error } = await supabase.functions.invoke("report-recipe-source", {
        body: { recipeId }
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      return data;
    }
  );
}

export function clonePreset(preset: PlannerPresetState | null) {
  return preset
    ? {
        ...preset,
        cuisines: [...preset.cuisines],
        dietaryTags: [...preset.dietaryTags],
        goalTags: [...preset.goalTags],
        baselineItems: [...preset.baselineItems],
        equipment: [...preset.equipment],
        householdMembers: preset.householdMembers.map((member) => ({ ...member })),
        mealTargets: {
          breakfast: { ...preset.mealTargets.breakfast },
          lunch: { ...preset.mealTargets.lunch },
          dinner: { ...preset.mealTargets.dinner }
        }
      }
    : {
        ...defaultPreset,
        cuisines: [...defaultPreset.cuisines],
        dietaryTags: [...defaultPreset.dietaryTags],
        goalTags: [...defaultPreset.goalTags],
        baselineItems: [...defaultPreset.baselineItems],
        equipment: [...defaultPreset.equipment],
        householdMembers: defaultPreset.householdMembers.map((member) => ({ ...member })),
        mealTargets: {
          breakfast: { ...defaultPreset.mealTargets.breakfast },
          lunch: { ...defaultPreset.mealTargets.lunch },
          dinner: { ...defaultPreset.mealTargets.dinner }
        },
        id: null
      };
}

export function toPremiumSummary(entitlement: EntitlementState | null) {
  if (!entitlement) {
    return {
      premium: false,
      freePlanUsed: false
    };
  }

  return {
    premium: entitlement.plan === "premium",
    freePlanUsed: entitlement.freeCompletedPlanCount >= entitlement.freeCompletedPlanLimit
  };
}

export function asErrorMessage(error: unknown, fallback: string) {
  return getMessage(error, fallback);
}

export const __test__ = {
  asNumber,
  asString,
  buildReasons,
  buildRecommendationContext,
  estimateMealUses,
  formatQuantity,
  getRecipeContentRow,
  inferEffortLabel,
  inferEffortLevel,
  mapPresetRow,
  mapRecipeRow,
  parseInstructionSteps
};
