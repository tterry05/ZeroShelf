import { createClient } from "@supabase/supabase-js";

import { parseCliArgs, requireEnv } from "./_shared/env.mjs";

const FLAGS = parseCliArgs(process.argv.slice(2));
const LIMIT = FLAGS.limit ? Math.max(1, Number(FLAGS.limit)) : 60;
const DRY_RUN = Boolean(FLAGS["dry-run"]);
const DATA_TYPES = FLAGS["data-types"]
  ? String(FLAGS["data-types"])
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
  : ["Foundation", "SR Legacy"];

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function printHelp() {
  console.log(`
Usage:
  node scripts/import-usda-ingredients.mjs [--limit 60] [--dry-run]

Options:
  --limit <n>            Number of ingredients to enrich (default: 60)
  --dry-run              Do not write changes to Supabase
  --data-types <csv>     USDA FDC dataType filter (default: Foundation,SR Legacy)

Env:
  SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY
  USDA_FDC_API_KEY
`.trim());
}

function createRuntime() {
  const SUPABASE_URL = requireEnv("SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_URL");
  const SUPABASE_SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  const USDA_FDC_API_KEY = requireEnv("USDA_FDC_API_KEY");

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  return { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, USDA_FDC_API_KEY, supabase };
}

async function usdaSearch(query) {
  const { USDA_FDC_API_KEY } = createRuntime();
  const response = await fetch(
    `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(USDA_FDC_API_KEY)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        dataType: DATA_TYPES,
        pageSize: 5
      })
    }
  );

  if (!response.ok) {
    throw new Error(`USDA search failed ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

async function usdaDetails(fdcId) {
  const { USDA_FDC_API_KEY } = createRuntime();
  const response = await fetch(
    `https://api.nal.usda.gov/fdc/v1/food/${encodeURIComponent(fdcId)}?api_key=${encodeURIComponent(USDA_FDC_API_KEY)}`,
    { method: "GET", headers: { Accept: "application/json" } }
  );

  if (!response.ok) {
    throw new Error(`USDA details failed ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

function choosePieceGrams(foodPortions) {
  const portions = Array.isArray(foodPortions) ? foodPortions : [];
  const candidates = portions
    .map((portion) => ({
      description: cleanText(portion?.portionDescription ?? portion?.measureUnit?.name ?? ""),
      gramWeight: Number(portion?.gramWeight ?? NaN)
    }))
    .filter((p) => p.description && Number.isFinite(p.gramWeight) && p.gramWeight > 0);

  // Prefer "1 medium/large/small" style.
  const pieceLike = candidates.filter((p) => /\b(1\s+)?(small|medium|large)\b/i.test(p.description));
  const pickFrom = pieceLike.length > 0 ? pieceLike : candidates;

  // Choose a stable-ish median.
  pickFrom.sort((a, b) => a.gramWeight - b.gramWeight);
  const mid = pickFrom[Math.floor(pickFrom.length / 2)];
  return mid?.gramWeight ?? null;
}

function inferPackageUnitKind(displayName, pieceGrams) {
  const lower = cleanText(displayName).toLowerCase();
  if (pieceGrams && /(onion|garlic|clove|egg|apple|banana|lime|lemon|avocado|pepper|potato|tomato)\b/.test(lower)) {
    return "each";
  }
  return null;
}

async function loadTargets() {
  const { supabase } = createRuntime();
  const { data, error } = await supabase
    .schema("catalog")
    .from("normalized_ingredients")
    .select("id, canonical_name, display_name, default_piece_grams, package_unit_kind")
    .or("default_piece_grams.is.null,package_unit_kind.is.null")
    .order("updated_at", { ascending: true })
    .limit(LIMIT);

  if (error) throw new Error(error.message);
  return data ?? [];
}

async function updateIngredient(id, patch) {
  const { supabase } = createRuntime();
  if (DRY_RUN) return;
  const { error } = await supabase.schema("catalog").from("normalized_ingredients").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

async function main() {
  if (FLAGS.help || FLAGS.h) {
    printHelp();
    return;
  }

  const targets = await loadTargets();
  console.log(`[usda] targets=${targets.length} limit=${LIMIT} dry_run=${DRY_RUN} data_types=${DATA_TYPES.join(",")}`);

  let enriched = 0;
  for (const ingredient of targets) {
    const query = ingredient.display_name ?? ingredient.canonical_name;
    if (!query) continue;

    try {
      const search = await usdaSearch(query);
      const best = Array.isArray(search?.foods) ? search.foods[0] : null;
      if (!best?.fdcId) {
        console.log(`[usda] miss "${query}"`);
        continue;
      }

      await sleep(120);
      const details = await usdaDetails(best.fdcId);
      const pieceGrams = ingredient.default_piece_grams ?? choosePieceGrams(details?.foodPortions);
      const unitKind = ingredient.package_unit_kind ?? inferPackageUnitKind(ingredient.display_name, pieceGrams);

      const patch = {};
      if (pieceGrams && ingredient.default_piece_grams == null) patch.default_piece_grams = pieceGrams;
      if (unitKind && ingredient.package_unit_kind == null) patch.package_unit_kind = unitKind;

      const keys = Object.keys(patch);
      if (keys.length === 0) {
        console.log(`[usda] nochange "${query}" fdc=${best.fdcId}`);
        continue;
      }

      await updateIngredient(ingredient.id, patch);
      enriched += 1;
      console.log(`[usda] updated "${query}" fdc=${best.fdcId} ${keys.join(",")}`);
    } catch (error) {
      console.log(`[usda] fail "${query}": ${error instanceof Error ? error.message : String(error)}`);
    }

    // Keep comfortably under 1000 req/hr by default.
    await sleep(500);
  }

  console.log(`[usda] done enriched=${enriched}`);
}

await main();
