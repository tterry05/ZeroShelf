import { createClient } from "@supabase/supabase-js";

import { parseCliArgs, requireEnv } from "./_shared/env.mjs";

const FLAGS = parseCliArgs(process.argv.slice(2));
const SUPABASE_URL = requireEnv("SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const SAMPLE_SIZE = Math.max(1, Number(FLAGS.sample ?? 3));
const RUN_ID = FLAGS["run-id"] ? String(FLAGS["run-id"]).trim() : null;
const SOURCE_KEY = FLAGS["source-key"] ? String(FLAGS["source-key"]).trim() : "punchfork";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

async function callInternalFunction(name, body) {
  const response = await fetch(`${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(`${name} failed: ${response.status} ${await response.text()}`);
  }

  return response.json();
}

async function resolveRunId() {
  if (RUN_ID) {
    return RUN_ID;
  }

  const { data, error } = await supabase
    .schema("ops")
    .from("recipe_import_runs")
    .select("id")
    .eq("source_key", SOURCE_KEY)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  assert(data?.id, `No ${SOURCE_KEY} import run found`);
  return data.id;
}

async function main() {
  const runId = await resolveRunId();
  console.log(`[verify] using run ${runId}`);

  const { data: itemRows, error: itemError } = await supabase
    .schema("ops")
    .from("recipe_import_run_items")
    .select("recipe_id, recipe_title, status")
    .eq("run_id", runId)
    .in("status", ["imported", "updated"]);

  if (itemError) {
    throw new Error(itemError.message);
  }

  const recipeIds = unique((itemRows ?? []).map((row) => row.recipe_id));
  assert(recipeIds.length > 0, "No imported or updated recipe ids found for this run");

  const { data: recipes, error: recipeError } = await supabase
    .schema("catalog")
    .from("recipes")
    .select(`
      id,
      title,
      source_category,
      source_area,
      dish_type_tags,
      goal_tags,
      quality_score,
      hosted_content_status,
      embedding,
      ingredient_embedding,
      recipe_contents(
        content_status,
        instruction_steps
      ),
      recipe_ingredients(
        normalized_ingredient_id,
        raw_text,
        normalized_ingredients(display_name)
      )
    `)
    .in("id", recipeIds);

  if (recipeError) {
    throw new Error(recipeError.message);
  }

  const recipeRows = recipes ?? [];
  assert(recipeRows.length === recipeIds.length, "Imported recipe count mismatch when reading catalog rows");

  const missingStyle = recipeRows.filter((row) => !row.embedding).length;
  const missingIngredient = recipeRows.filter((row) => !row.ingredient_embedding).length;
  assert(missingStyle === 0, `${missingStyle} imported recipes are missing style embeddings`);
  assert(missingIngredient === 0, `${missingIngredient} imported recipes are missing ingredient embeddings`);

  const withCategory = recipeRows.filter((row) => row.source_category).length;
  const withArea = recipeRows.filter((row) => row.source_area).length;
  const withDishTags = recipeRows.filter((row) => Array.isArray(row.dish_type_tags) && row.dish_type_tags.length > 0).length;
  const withGoalTags = recipeRows.filter((row) => Array.isArray(row.goal_tags) && row.goal_tags.length > 0).length;
  const withQualityScore = recipeRows.filter((row) => typeof row.quality_score === "number").length;
  const withHostedSnapshot = recipeRows.filter((row) => row.hosted_content_status === "hosted_snapshot").length;
  const withInstructions = recipeRows.filter((row) => {
    const content = Array.isArray(row.recipe_contents) ? row.recipe_contents[0] : row.recipe_contents;
    return Array.isArray(content?.instruction_steps) && content.instruction_steps.length > 0;
  }).length;

  console.log(`[verify] recipes imported: ${recipeRows.length}`);
  console.log(`[verify] source_category coverage: ${withCategory}/${recipeRows.length}`);
  console.log(`[verify] source_area coverage: ${withArea}/${recipeRows.length}`);
  console.log(`[verify] dish_type_tags coverage: ${withDishTags}/${recipeRows.length}`);
  console.log(`[verify] goal_tags coverage: ${withGoalTags}/${recipeRows.length}`);
  console.log(`[verify] quality_score coverage: ${withQualityScore}/${recipeRows.length}`);
  console.log(`[verify] hosted snapshot coverage: ${withHostedSnapshot}/${recipeRows.length}`);
  console.log(`[verify] hosted instructions coverage: ${withInstructions}/${recipeRows.length}`);

  const sampleRecipes = recipeRows
    .filter((row) => Array.isArray(row.recipe_ingredients) && row.recipe_ingredients.length >= 3)
    .slice(0, SAMPLE_SIZE);

  assert(sampleRecipes.length > 0, "No imported recipes available for compatibility verification");

  for (const recipe of sampleRecipes) {
    const ingredientQuery = unique(
      recipe.recipe_ingredients
        .map((ingredient) => ingredient.normalized_ingredients?.display_name ?? cleanText(ingredient.raw_text))
        .slice(0, 6)
    ).join(", ");

    const styleQuery = unique([
      recipe.title,
      ...(recipe.dish_type_tags ?? []),
      ...(recipe.goal_tags ?? []),
      recipe.source_area
    ]).join(", ");

    const [ingredientEmbeddingPayload, styleEmbeddingPayload] = await Promise.all([
      callInternalFunction("query-embedding", { query: ingredientQuery }),
      callInternalFunction("query-embedding", { query: styleQuery })
    ]);

    const { data: rankedRows, error: rankError } = await supabase.rpc("rank_recipe_candidates", {
      p_ingredient_query_embedding: ingredientEmbeddingPayload.embedding,
      p_style_query_embedding: styleEmbeddingPayload.embedding,
      p_selected_recipe_ids: [recipe.id],
      p_inventory_ingredient_ids: [],
      p_baseline_items: [],
      p_cuisine_tags: [],
      p_goal_tags: recipe.goal_tags ?? [],
      p_match_count: 3
    });

    if (rankError) {
      throw new Error(rankError.message);
    }

    const results = rankedRows ?? [];
    assert(results.length > 0, `No ranked candidates returned for ${recipe.title}`);
    assert(
      Number(results[0].ingredient_overlap_count ?? 0) > 0,
      `Top recommendation for ${recipe.title} did not show any ingredient overlap`
    );

    console.log(`[verify] ${recipe.title}`);
    for (const result of results) {
      console.log(
        `  -> ${result.title} | overlap=${result.ingredient_overlap_count} | package_fit=${result.package_fit_score} | score=${result.compatibility_score}`
      );
    }
  }
}

await main();
