import { createClient } from "@supabase/supabase-js";

import { parseCliArgs, requireEnv } from "./_shared/env.mjs";
import { cleanText, unique } from "./_shared/usda.mjs";

const FLAGS = parseCliArgs(process.argv.slice(2));
const SUPABASE_URL = requireEnv("SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const RUN_ID = FLAGS["run-id"] ? String(FLAGS["run-id"]).trim() : null;
const SAMPLE_SIZE = FLAGS.sample ? Math.max(1, Math.min(10, Number(FLAGS.sample))) : 5;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function resolveRunId() {
  if (RUN_ID) {
    return RUN_ID;
  }

  const { data, error } = await supabase.rpc("list_usda_import_runs", {
    p_limit: 1
  });

  if (error) {
    throw new Error(error.message);
  }

  const run = Array.isArray(data) ? data[0] : null;
  assert(run?.id, "No USDA import run found");
  return run.id;
}

async function main() {
  const runId = await resolveRunId();
  console.log(`[verify] using run ${runId}`);

  const { data: runRows, error: runError } = await supabase.rpc("list_usda_import_runs", {
    p_limit: 50
  });

  if (runError) {
    throw new Error(runError.message);
  }

  const run = (Array.isArray(runRows) ? runRows : []).find((row) => row.id === runId);
  assert(run?.id, "Run record was not found");

  const { data: items, error: itemError } = await supabase.rpc("list_usda_import_run_items", {
    p_run_id: runId
  });

  if (itemError) {
    throw new Error(itemError.message);
  }

  const runItems = items ?? [];
  assert(runItems.length > 0, "No USDA import run items were found");

  const importedItems = runItems.filter((row) => row.status === "imported");
  const failedItems = runItems.filter((row) => row.status === "failed");
  const notFoundItems = runItems.filter((row) => row.status === "not_found");

  assert(importedItems.length > 0, "No imported USDA rows were recorded");

  const importedIngredientIds = unique(importedItems.map((row) => row.normalized_ingredient_id).filter(Boolean));
  assert(importedIngredientIds.length > 0, "Imported USDA rows did not produce any normalized ingredient ids");

  const { data: ingredients, error: ingredientError } = await supabase
    .schema("catalog")
    .from("normalized_ingredients")
    .select("id, canonical_name, display_name, ingredient_family, package_unit_kind")
    .in("id", importedIngredientIds);

  if (ingredientError) {
    throw new Error(ingredientError.message);
  }

  assert((ingredients ?? []).length === importedIngredientIds.length, "Some imported normalized ingredients are missing from catalog.normalized_ingredients");

  const { data: linkedRows, error: linkedError } = await supabase
    .schema("catalog")
    .from("recipe_ingredients")
    .select("id, raw_text, normalized_ingredient_id, normalized_ingredients(display_name)")
    .in("normalized_ingredient_id", importedIngredientIds);

  if (linkedError) {
    throw new Error(linkedError.message);
  }

  const linkedCount = linkedRows?.length ?? 0;

  console.log(`[verify] run status: ${run.status}`);
  console.log(`[verify] terms: ${runItems.length}`);
  console.log(`[verify] imported: ${importedItems.length}`);
  console.log(`[verify] not found: ${notFoundItems.length}`);
  console.log(`[verify] failed: ${failedItems.length}`);
  console.log(`[verify] normalized ingredients: ${ingredients.length}`);
  console.log(`[verify] recipe ingredient links: ${linkedCount}`);

  const familyCoverage = (ingredients ?? []).filter((row) => cleanText(row.ingredient_family)).length;
  const packageCoverage = (ingredients ?? []).filter((row) => cleanText(row.package_unit_kind)).length;
  console.log(`[verify] ingredient_family coverage: ${familyCoverage}/${ingredients.length}`);
  console.log(`[verify] package_unit_kind coverage: ${packageCoverage}/${ingredients.length}`);

  const sample = (ingredients ?? []).slice(0, SAMPLE_SIZE);
  for (const ingredient of sample) {
    console.log(
      `[verify] ${ingredient.display_name} | canonical=${ingredient.canonical_name} | family=${ingredient.ingredient_family ?? "null"} | package=${ingredient.package_unit_kind ?? "null"}`
    );
  }

  assert(failedItems.length === 0, "One or more USDA search terms failed");
}

await main();
