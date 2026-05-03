import { createClient } from "@supabase/supabase-js";

import { parseCliArgs, requireEnv } from "./_shared/env.mjs";
import {
  canonicalizeQuery,
  cleanText,
  deriveIngredientFamily,
  derivePackageUnitKind,
  extractPackageSize,
  fetchFoodDataCentral,
  normalizeUsdaName,
  pickBestFoodResult,
  unique
} from "./_shared/usda.mjs";

const FLAGS = parseCliArgs(process.argv.slice(2));
const SUPABASE_URL = requireEnv("SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const USDA_API_KEY = requireEnv("USDA_API_KEY", "USDA_FDC_API_KEY", "FDC_API_KEY");

const LIMIT = FLAGS.limit ? Math.max(1, Number(FLAGS.limit)) : 250;
const PAGE_SIZE = FLAGS["page-size"] ? Math.max(1, Math.min(50, Number(FLAGS["page-size"]))) : 50;
const QUERY_FILE = FLAGS["query-file"] ? String(FLAGS["query-file"]).trim() : null;
const INLINE_QUERIES = FLAGS.query ? String(FLAGS.query).trim() : FLAGS.queries ? String(FLAGS.queries).trim() : null;
const DRY_RUN = Boolean(FLAGS["dry-run"]);
const OVERWRITE_LINKS = Boolean(FLAGS["overwrite-links"]);
const MAX_ROWS_PER_TERM = FLAGS["max-rows-per-term"]
  ? Math.max(1, Math.min(250, Number(FLAGS["max-rows-per-term"])))
  : 50;
const RUN_NAME = FLAGS["run-name"] ? String(FLAGS["run-name"]).trim() : "USDA FoodData Central";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

function printHelp() {
  console.log(
    [
      "Usage:",
      "  node scripts/import-usda-fooddata.mjs --query-file <path> [--limit 250]",
      '  node scripts/import-usda-fooddata.mjs --query "chicken breast, onion" [--limit 50]',
      "",
      "Default mode:",
      "  Reads recipe ingredient text from the database, normalizes it into USDA search terms,",
      "  searches FoodData Central, upserts catalog.normalized_ingredients, and backfills",
      "  missing catalog.recipe_ingredients.normalized_ingredient_id links.",
      "",
      "Options:",
      "  --query-file <path>        Newline-delimited list of explicit USDA search terms",
      "  --query <csv>              Comma-delimited search terms",
      "  --limit <n>                Max unique terms to process (default: 250)",
      "  --page-size <n>            USDA search page size (default: 50, max: 50)",
      "  --max-rows-per-term <n>    Limit how many matching recipe_ingredients rows are backfilled per term",
      "  --overwrite-links          Replace mismatched recipe_ingredients links instead of only filling blanks",
      "  --dry-run                  Search USDA and print the planned writes without saving to Supabase",
      "  --run-name <name>          Human-readable label stored in the import run record",
      "",
      "Env:",
      "  SUPABASE_URL",
      "  SUPABASE_SERVICE_ROLE_KEY",
      "  USDA_API_KEY"
    ].join("\n")
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseList(value) {
  return unique(
    String(value ?? "")
      .split(/[\n,]/g)
      .map((part) => cleanText(part))
      .filter(Boolean)
  );
}

function bucketKey(value) {
  return canonicalizeQuery(value);
}

function shouldKeepQuery(value) {
  const text = bucketKey(value);
  if (!text) return false;
  if (text.length < 2) return false;
  if (/^\d+$/.test(text)) return false;
  return true;
}

async function readQueryFile(filePath) {
  const fs = await import("node:fs/promises");
  return parseList(await fs.readFile(filePath, "utf8"));
}

async function loadDatabaseSeeds() {
  const { data, error } = await supabase
    .schema("catalog")
    .from("recipe_ingredients")
    .select(
      `
        id,
        raw_text,
        normalized_ingredient_id,
        normalized_ingredients(display_name, canonical_name)
      `
    );

  if (error) {
    throw new Error(error.message);
  }

  const buckets = new Map();

  for (const row of data ?? []) {
    const displayName = cleanText(row.normalized_ingredients?.display_name);
    const canonicalName = cleanText(row.normalized_ingredients?.canonical_name);
    const candidate = bucketKey(displayName || canonicalName || row.raw_text);
    if (!shouldKeepQuery(candidate)) {
      continue;
    }

    const existing = buckets.get(candidate) ?? {
      queryText: candidate,
      sourceRowIds: [],
      sampleTexts: [],
      prelinkedCount: 0
    };
    existing.sourceRowIds.push(row.id);
    existing.sampleTexts.push(cleanText(row.raw_text));
    if (row.normalized_ingredient_id) {
      existing.prelinkedCount += 1;
    }
    buckets.set(candidate, existing);
  }

  return [...buckets.values()].sort((left, right) => {
    const leftScore = left.sourceRowIds.length - left.prelinkedCount;
    const rightScore = right.sourceRowIds.length - right.prelinkedCount;
    return rightScore - leftScore || right.sourceRowIds.length - left.sourceRowIds.length || left.queryText.localeCompare(right.queryText);
  });
}

async function loadQueryTerms() {
  if (QUERY_FILE) {
    const terms = (await readQueryFile(QUERY_FILE)).map((queryText) => ({
      queryText: bucketKey(queryText),
      sourceRowIds: [],
      sampleTexts: [],
      prelinkedCount: 0
    }));
    return unique(terms.map((term) => term.queryText)).map((queryText) => ({
      queryText,
      sourceRowIds: [],
      sampleTexts: [],
      prelinkedCount: 0
    }));
  }

  if (INLINE_QUERIES) {
    const terms = parseList(INLINE_QUERIES).map((queryText) => ({
      queryText: bucketKey(queryText),
      sourceRowIds: [],
      sampleTexts: [],
      prelinkedCount: 0
    }));
    return unique(terms.map((term) => term.queryText)).map((queryText) => ({
      queryText,
      sourceRowIds: [],
      sampleTexts: [],
      prelinkedCount: 0
    }));
  }

  return loadDatabaseSeeds();
}

async function createRun(config) {
  if (DRY_RUN) {
    return { id: null };
  }

  const { data, error } = await supabase.rpc("start_usda_import_run", {
    p_source_name: RUN_NAME,
    p_source_key: "usda_fooddata_central",
    p_config_json: config,
    p_initiated_by: "manual_cli"
  });

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to create USDA import run");
  }

  return { id: data };
}

async function finishRun(runId, status, stats, notes = null) {
  if (DRY_RUN || !runId) {
    return;
  }

  const { error } = await supabase.rpc("finish_usda_import_run", {
    p_run_id: runId,
    p_status: status,
    p_stats_json: stats,
    p_notes: notes
  });

  if (error) {
    throw new Error(error.message);
  }
}

async function recordRunItem(runId, item) {
  if (DRY_RUN || !runId) {
    return;
  }

  const { error } = await supabase.rpc("record_usda_import_run_item", {
    p_run_id: runId,
    p_query_text: item.query_text,
    p_external_food_id: item.external_food_id,
    p_food_name: item.food_name,
    p_data_type: item.data_type,
    p_status: item.status,
    p_normalized_ingredient_id: item.normalized_ingredient_id,
    p_notes: item.notes,
    p_payload_json: item.payload_json
  });

  if (error) {
    throw new Error(error.message);
  }
}

async function upsertNormalizedIngredient(food, selected, runContext) {
  const canonicalName = bucketKey(selected?.description ?? food?.description ?? runContext.queryText);
  const displayName = normalizeUsdaName(selected?.description ?? food?.description ?? runContext.queryText);

  const payload = {
    canonical_name: canonicalName,
    display_name: displayName,
    ingredient_family: deriveIngredientFamily(selected ?? food),
    package_unit_kind: derivePackageUnitKind(selected ?? food),
    default_density: null,
    default_piece_grams: null,
    shelf_life_days_open: null,
    shelf_life_days_unopened: null
  };

  if (DRY_RUN) {
    return { id: null, payload };
  }

  const { data, error } = await supabase
    .schema("catalog")
    .from("normalized_ingredients")
    .upsert(payload, { onConflict: "canonical_name" })
    .select("id, canonical_name, display_name")
    .single();

  if (error || !data?.id) {
    throw new Error(error?.message ?? `Unable to upsert normalized ingredient for ${runContext.queryText}`);
  }

  return data;
}

async function backfillRecipeIngredientLinks(runContext, normalizedIngredientId) {
  if (DRY_RUN || !runContext.sourceRowIds.length) {
    return 0;
  }

  const rowIds = runContext.sourceRowIds.slice(0, MAX_ROWS_PER_TERM);
  const { data, error } = await supabase
    .schema("catalog")
    .from("recipe_ingredients")
    .select("id, normalized_ingredient_id")
    .in("id", rowIds);

  if (error) {
    throw new Error(error.message);
  }

  const updateIds = (data ?? [])
    .filter((row) => OVERWRITE_LINKS || !row.normalized_ingredient_id || row.normalized_ingredient_id === normalizedIngredientId)
    .map((row) => row.id);

  if (updateIds.length === 0) {
    return 0;
  }

  const { error: updateError } = await supabase
    .schema("catalog")
    .from("recipe_ingredients")
    .update({ normalized_ingredient_id: normalizedIngredientId })
    .in("id", updateIds);

  if (updateError) {
    throw new Error(updateError.message);
  }

  return updateIds.length;
}

async function searchTerm(queryText) {
  const response = await fetchFoodDataCentral(
    "/foods/search",
    USDA_API_KEY,
    {
      query: queryText,
      pageSize: PAGE_SIZE
    }
  );

  const foods = Array.isArray(response?.foods) ? response.foods : [];
  return {
    foods,
    response
  };
}

async function fetchFoodDetails(fdcId) {
  return fetchFoodDataCentral(`/food/${fdcId}`, USDA_API_KEY);
}

async function processBucket(runId, bucket) {
  const queryText = bucketKey(bucket.queryText);
    const search = await searchTerm(queryText);
  const selected = pickBestFoodResult(queryText, search.foods);

  if (!selected) {
    const item = {
      run_id: runId,
      query_text: queryText,
      external_food_id: `query:${queryText}`,
      food_name: null,
      data_type: null,
      status: "not_found",
      notes: "No USDA result returned for this query",
      payload_json: { search }
    };
    await recordRunItem(runId, item);
    return { status: "not_found", queryText };
  }

  const detail = await fetchFoodDetails(selected.fdcId);
  const normalizedIngredient = await upsertNormalizedIngredient(detail, selected, bucket);
  const backfilledCount = normalizedIngredient.id ? await backfillRecipeIngredientLinks(bucket, normalizedIngredient.id) : 0;
  const packageSize = extractPackageSize(detail);

  const item = {
    run_id: runId,
    query_text: queryText,
    external_food_id: String(selected.fdcId),
    food_name: cleanText(detail?.description ?? selected.description),
    data_type: cleanText(detail?.dataType ?? selected.dataType),
    status: "imported",
    normalized_ingredient_id: normalizedIngredient.id,
    notes:
      backfilledCount > 0
        ? `Backfilled ${backfilledCount} recipe ingredient row(s)`
        : "Imported normalized ingredient only",
    payload_json: {
      queryText,
      sampleTexts: bucket.sampleTexts.slice(0, 5),
      sourceRowCount: bucket.sourceRowIds.length,
      selected,
      detail,
      packageSize,
      backfilledCount
    }
  };
  await recordRunItem(runId, item);

  return {
    status: "imported",
    queryText,
    normalizedIngredientId: normalizedIngredient.id,
    backfilledCount,
    packageSize
  };
}

async function main() {
  if (FLAGS.help || FLAGS.h) {
    printHelp();
    return;
  }

  const buckets = (await loadQueryTerms()).slice(0, LIMIT);
  if (buckets.length === 0) {
    throw new Error("No USDA ingredient queries were found");
  }

  const run = await createRun({
    limit: LIMIT,
    pageSize: PAGE_SIZE,
    queryFile: QUERY_FILE,
    inlineQueries: INLINE_QUERIES,
    overwriteLinks: OVERWRITE_LINKS,
    sourceMode: QUERY_FILE ? "query-file" : INLINE_QUERIES ? "inline" : "database"
  });

  console.log(`[usda] start terms=${buckets.length} dry_run=${DRY_RUN} page_size=${PAGE_SIZE}`);

  const stats = {
    total_terms: buckets.length,
    imported: 0,
    not_found: 0,
    failed: 0,
    backfilled_rows: 0
  };

  for (let index = 0; index < buckets.length; index += 1) {
    const bucket = buckets[index];
    try {
      const result = await processBucket(run.id, bucket);
      if (result.status === "imported") {
        stats.imported += 1;
        stats.backfilled_rows += result.backfilledCount ?? 0;
        console.log(
          `[usda] ${index + 1}/${buckets.length} ${bucket.queryText} -> ${result.normalizedIngredientId ?? "dry-run"}`
        );
      } else {
        stats.not_found += 1;
        console.log(`[usda] ${index + 1}/${buckets.length} ${bucket.queryText} -> not found`);
      }
    } catch (error) {
      stats.failed += 1;
      console.log(
        `[usda] ${index + 1}/${buckets.length} ${bucket.queryText} failed: ${error instanceof Error ? error.message : String(error)}`
      );
      if (!DRY_RUN && run.id) {
        await recordRunItem(run.id, {
          run_id: run.id,
          query_text: bucket.queryText,
          external_food_id: `query:${bucket.queryText}`,
          food_name: null,
          data_type: null,
          status: "failed",
          notes: error instanceof Error ? error.message : String(error),
          payload_json: {
            sampleTexts: bucket.sampleTexts.slice(0, 5),
            sourceRowCount: bucket.sourceRowIds.length
          }
        });
      }
    }

    await sleep(100);
  }

  console.log(
    `[usda] done imported=${stats.imported} not_found=${stats.not_found} failed=${stats.failed} backfilled_rows=${stats.backfilled_rows}`
  );

  await finishRun(
    run.id,
    stats.failed > 0 ? "partial" : "completed",
    stats,
    stats.failed > 0 ? "Some USDA search terms failed" : null
  );
}

await main();
