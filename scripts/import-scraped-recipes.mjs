import { createClient } from "@supabase/supabase-js";

import { parseCliArgs, requireEnv } from "./_shared/env.mjs";
import {
  buildNormalizationInputFromSnapshot,
  deriveHostedContentStatus,
  extractHostedRecipeSnapshot,
  fetchSourcePage
} from "./_shared/recipe-scrape.mjs";

const FLAGS = parseCliArgs(process.argv.slice(2));
const SUPABASE_URL = requireEnv("SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");

const SOURCE_NAME = String(FLAGS["source-name"] ?? "Scraped").trim() || "Scraped";
const SOURCE_KEY = String(FLAGS["source-key"] ?? "scraped").trim() || "scraped";
const SITEMAP_URL = FLAGS.sitemap ? String(FLAGS.sitemap).trim() : null;
const URL_FILE = FLAGS["url-file"] ? String(FLAGS["url-file"]).trim() : null;
const WP_BASE = FLAGS["wp-base"] ? String(FLAGS["wp-base"]).trim().replace(/\/+$/, "") : null;
const WP_ROUTE = String(FLAGS["wp-route"] ?? "wp/v2/posts").trim() || "wp/v2/posts";
const WP_PAGES = FLAGS["wp-pages"] ? Math.max(1, Math.min(25, Number(FLAGS["wp-pages"]))) : 3;
const SITEMAP_CHILD_INCLUDE = FLAGS["sitemap-child-include"]
  ? new RegExp(String(FLAGS["sitemap-child-include"]))
  : null;
const SITEMAP_CHILD_EXCLUDE = FLAGS["sitemap-child-exclude"]
  ? new RegExp(String(FLAGS["sitemap-child-exclude"]))
  : null;
const LIMIT = FLAGS.limit ? Math.max(1, Number(FLAGS.limit)) : 25;
const CONCURRENCY = FLAGS.concurrency ? Math.max(1, Math.min(8, Number(FLAGS.concurrency))) : 3;
const DRY_RUN = Boolean(FLAGS["dry-run"]);
const SKIP_AI = Boolean(FLAGS["skip-ai"]);
const USER_AGENT = FLAGS["user-agent"] ? String(FLAGS["user-agent"]).trim() : undefined;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
});

function printHelp() {
  console.log(`
Usage:
  node scripts/import-scraped-recipes.mjs --sitemap <url> [--limit 25] [--concurrency 3]
  node scripts/import-scraped-recipes.mjs --url-file <path> [--limit 25] [--concurrency 3]
  node scripts/import-scraped-recipes.mjs --wp-base <https://site> [--wp-pages 3] [--limit 25]

Required:
  --sitemap <url>        Sitemap XML URL containing recipe URLs
  --url-file <path>      Newline-delimited URL list (lines starting with # are ignored)
  --wp-base <url>        WordPress site base URL to crawl via wp-json

Options:
  --source-name <name>   Source label stored as publisher/source (default: Scraped)
  --source-key <key>     Source key for content_source (default: scraped)
  --limit <n>            Max URLs to process (default: 25)
  --concurrency <n>      Parallel fetch workers (1-8, default: 3)
  --wp-route <route>     WordPress REST route (default: wp/v2/posts)
  --wp-pages <n>         WordPress pages to fetch (default: 3)
  --sitemap-child-include <regex>  Only recurse child sitemaps matching this pattern
  --sitemap-child-exclude <regex>  Skip child sitemaps matching this pattern
  --dry-run              Scrape and parse without writing to Supabase
  --skip-ai              Skip recipe-source-normalize tags pass
  --user-agent <ua>      Override User-Agent for fetches

Env:
  SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY
`.trim());
}

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

function normalizeTag(value) {
  const text = cleanText(value);
  return text ? text.toLowerCase() : null;
}

function parseIngredientLine(rawLine) {
  const rawText = cleanText(rawLine);
  if (!rawText) return null;

  // Heuristic: strip parentheticals and trailing punctuation.
  let normalized = rawText.replace(/\([^)]*\)/g, " ").replace(/[.,;:]+$/g, "").trim();

  // Heuristic: strip leading quantity + unit fragments.
  normalized = normalized
    .replace(
      /^\s*(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(?:x\s*)?(?:\w+\.)?\s*/i,
      ""
    )
    .replace(
      /^\s*(?:cup|cups|tbsp|tablespoon|tablespoons|tsp|teaspoon|teaspoons|oz|ounce|ounces|lb|pound|pounds|g|kg|ml|l|pinch|dash|clove|cloves|slice|slices|can|cans|package|packages)\b/i,
      ""
    )
    .trim();

  // If we over-stripped, fall back to the raw line.
  const ingredientName = normalized.length >= 2 ? normalized : rawText;

  return {
    ingredientName,
    rawText
  };
}

function inferQualityScore(snapshot) {
  let score = 58;
  if ((snapshot.ingredients?.length ?? 0) >= 5) score += 8;
  if ((snapshot.ingredients?.length ?? 0) >= 8) score += 5;
  if ((snapshot.instructions?.length ?? 0) >= 4) score += 10;
  if (cleanText(snapshot.imageUrl)) score += 6;
  return Number(Math.max(45, Math.min(86, score)).toFixed(4));
}

function inferMealPrepScore(snapshot) {
  let score = 0.35;
  const ingredientCount = snapshot.ingredients?.length ?? 0;
  const stepCount = snapshot.instructions?.length ?? 0;
  const totalTime = snapshot.totalTimeMinutes ?? null;

  if (ingredientCount >= 5) score += 0.12;
  if (ingredientCount >= 8) score += 0.08;
  if (stepCount >= 4) score += 0.15;
  if (stepCount >= 8) score += 0.08;
  if (typeof totalTime === "number" && totalTime <= 30) score += 0.15;
  if (typeof totalTime === "number" && totalTime <= 45) score += 0.08;
  if (cleanText(snapshot.imageUrl)) score += 0.04;

  return Number(Math.max(0, Math.min(1, score)).toFixed(4));
}

function inferFitScores(mealRole, snapshot) {
  const hasQuickTime = (snapshot.totalTimeMinutes ?? 9999) <= 45;
  const prep = inferMealPrepScore(snapshot);

  if (mealRole === "lunch") {
    return { lunch: 0.9, dinner: hasQuickTime ? 0.6 : 0.4 };
  }

  if (mealRole === "dinner") {
    return { lunch: hasQuickTime ? 0.5 : 0.3, dinner: 0.9 };
  }

  return {
    lunch: Number(Math.max(0.2, Math.min(0.9, 0.45 + prep / 2)).toFixed(4)),
    dinner: Number(Math.max(0.2, Math.min(0.9, 0.45 + prep / 2)).toFixed(4))
  };
}

async function loadNormalizedIngredientCache() {
  const { data, error } = await supabase
    .schema("catalog")
    .from("normalized_ingredients")
    .select("id, canonical_name, display_name");

  if (error) throw new Error(error.message);
  const cache = new Map();
  for (const row of data ?? []) {
    cache.set(cleanText(row.canonical_name).toLowerCase(), row.id);
    cache.set(cleanText(row.display_name).toLowerCase(), row.id);
  }
  return cache;
}

function canonicalizeIngredientName(name) {
  return cleanText(name)
    .toLowerCase()
    .replace(/\b(fresh|finely|roughly|chopped|minced|diced|sliced|optional)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function ensureNormalizedIngredient(cache, ingredientName) {
  const canonicalName = canonicalizeIngredientName(ingredientName);
  const existingId = cache.get(canonicalName) ?? cache.get(cleanText(ingredientName).toLowerCase());
  if (existingId) return existingId;

  const { data, error } = await supabase
    .schema("catalog")
    .from("normalized_ingredients")
    .upsert(
      {
        canonical_name: canonicalName,
        display_name: cleanText(ingredientName),
        ingredient_family: null,
        package_unit_kind: null
      },
      { onConflict: "canonical_name" }
    )
    .select("id")
    .single();

  if (error || !data?.id) throw new Error(error?.message ?? `Unable to upsert normalized ingredient ${ingredientName}`);
  cache.set(canonicalName, data.id);
  cache.set(cleanText(ingredientName).toLowerCase(), data.id);
  return data.id;
}

async function upsertRecipeSource(sourceUrl, sourceName) {
  const hostname = (() => {
    try {
      return new URL(sourceUrl).hostname;
    } catch {
      return null;
    }
  })();

  const { data, error } = await supabase
    .schema("catalog")
    .from("recipe_sources")
    .upsert(
      {
        source_url: sourceUrl,
        source_name: cleanText(sourceName || hostname || SOURCE_NAME),
        source_domain: hostname
      },
      { onConflict: "source_url" }
    )
    .select("id")
    .single();

  if (error || !data?.id) throw new Error(error?.message ?? "Unable to upsert recipe source");
  return data.id;
}

async function upsertRecipeRow(sourceId, normalized, existingId = null) {
  const payload = {
    source_id: sourceId,
    title: normalized.title,
    summary: normalized.summary,
    image_url: normalized.imageUrl,
    source_url: normalized.sourceUrl,
    source_name: normalized.sourceName,
    source_category: normalized.sourceCategory,
    source_area: normalized.sourceArea,
    servings_default: normalized.servingsDefault,
    prep_time_minutes: normalized.prepTimeMinutes,
    cook_time_minutes: normalized.cookTimeMinutes,
    total_time_minutes: normalized.totalTimeMinutes,
    meal_role: normalized.mealRole,
    batch_friendly: normalized.batchFriendly,
    meal_prep_score: normalized.mealPrepScore,
    lunch_fit_score: normalized.lunchFitScore,
    dinner_fit_score: normalized.dinnerFitScore,
    max_repeat_uses: normalized.maxRepeatUses,
    cuisine_tags: normalized.cuisineTags,
    dietary_tags: normalized.dietaryTags,
    dish_type_tags: normalized.dishTypeTags,
    goal_tags: normalized.goalTags,
    equipment_tags: normalized.equipmentTags,
    is_selectable: normalized.isSelectable,
    hosted_content_status: normalized.hostedContentStatus,
    quality_score: normalized.qualityScore,
    quality_score_source: normalized.qualityScoreSource,
    source_rating_value: normalized.sourceRatingValue,
    source_rating_count: normalized.sourceRatingCount,
    source_rating_scale: normalized.sourceRatingScale,
    publisher_name: normalized.publisherName,
    publisher_url: normalized.publisherUrl
  };

  const { data, error } = await supabase
    .schema("catalog")
    .from("recipes")
    .upsert(existingId ? { id: existingId, ...payload } : payload, { onConflict: "id" })
    .select("id")
    .single();

  if (error || !data?.id) throw new Error(error?.message ?? "Unable to upsert recipe row");
  return data.id;
}

async function upsertRecipeContent(recipeId, normalized) {
  const { error } = await supabase
    .schema("catalog")
    .from("recipe_contents")
    .upsert(
      {
        recipe_id: recipeId,
        content_status: normalized.hostedContentStatus,
        content_source: normalized.contentSource,
        author_name: normalized.authorName,
        attribution_text: normalized.attributionText,
        yield_text: normalized.yieldText,
        time_text: normalized.timeText,
        hero_description: normalized.heroDescription,
        ingredient_groups: normalized.ingredientGroups,
        instruction_steps: normalized.instructionSteps,
        equipment_items: normalized.equipmentItems,
        storage_notes: normalized.storageNotes,
        raw_schema: normalized.rawSchema,
        fetched_at: new Date().toISOString()
      },
      { onConflict: "recipe_id" }
    );

  if (error) throw new Error(error.message);
}

async function replaceRecipeIngredients(recipeId, ingredientLines, ingredientCache) {
  await supabase.schema("catalog").from("recipe_ingredients").delete().eq("recipe_id", recipeId);

  for (let index = 0; index < ingredientLines.length; index += 1) {
    const line = ingredientLines[index];
    const parsed = parseIngredientLine(line);
    if (!parsed) continue;

    const normalizedId = await ensureNormalizedIngredient(ingredientCache, parsed.ingredientName);
    const { error } = await supabase.schema("catalog").from("recipe_ingredients").insert({
      recipe_id: recipeId,
      position: index + 1,
      raw_text: parsed.rawText,
      normalized_ingredient_id: normalizedId,
      quantity_value: null,
      quantity_unit: null,
      normalized_quantity_base: null,
      normalized_base_unit: null,
      optional: /\boptional\b/i.test(parsed.rawText),
      pantry_staple_candidate: false
    });
    if (error) throw new Error(error.message);
  }
}

async function readUrlFile(filePath) {
  const fs = await import("node:fs/promises");
  const raw = await fs.readFile(filePath, "utf8");
  return raw
    .split(/\r?\n/g)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

async function fetchSitemapUrls(sitemapUrl) {
  const response = await fetch(sitemapUrl, {
    method: "GET",
    headers: { "User-Agent": USER_AGENT ?? undefined }
  });
  const xml = await response.text();

  const urls = [];

  // Sitemap index: <sitemap><loc>child-sitemap</loc></sitemap>
  const indexPattern = /<sitemap>\s*[\s\S]*?<loc>\s*([^<\s]+)\s*<\/loc>[\s\S]*?<\/sitemap>/gi;
  const indexMatches = [...xml.matchAll(indexPattern)].map((match) => cleanText(match[1])).filter(Boolean);
  if (indexMatches.length > 0) {
    for (const child of indexMatches) {
      if (SITEMAP_CHILD_INCLUDE && !SITEMAP_CHILD_INCLUDE.test(child)) {
        continue;
      }
      if (SITEMAP_CHILD_EXCLUDE && SITEMAP_CHILD_EXCLUDE.test(child)) {
        continue;
      }
      try {
        urls.push(...(await fetchSitemapUrls(child)));
      } catch (error) {
        console.log(
          `[scrape] sitemap child failed ${child}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
      await sleep(120);
    }
    return urls;
  }

  // URL set: <url><loc>page</loc></url>
  const urlPattern = /<url>\s*[\s\S]*?<loc>\s*([^<\s]+)\s*<\/loc>[\s\S]*?<\/url>/gi;
  for (const match of xml.matchAll(urlPattern)) {
    urls.push(cleanText(match[1]));
  }

  // Fallback: any <loc>
  if (urls.length === 0) {
    const locPattern = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
    for (const match of xml.matchAll(locPattern)) {
      urls.push(cleanText(match[1]));
    }
  }

  return urls;
}

async function fetchWordpressUrls() {
  if (!WP_BASE) return [];
  const urls = [];

  for (let page = 1; page <= WP_PAGES; page += 1) {
    const apiUrl = `${WP_BASE}/wp-json/${WP_ROUTE}?per_page=100&page=${page}&_embed=1`;
    const response = await fetch(apiUrl, {
      method: "GET",
      headers: { "User-Agent": USER_AGENT ?? undefined, Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`wp-json failed ${response.status} for ${apiUrl}`);
    }

    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      break;
    }

    for (const row of rows) {
      const link = typeof row?.link === "string" ? row.link : null;
      if (link) urls.push(link);
    }
    await sleep(120);
  }

  return urls;
}

function isProbablyRecipeUrl(url) {
  const lower = url.toLowerCase();
  return (
    lower.includes("/recipe") ||
    lower.includes("/recipes/") ||
    lower.includes("/premium/") ||
    lower.includes("/cooking/recipe") ||
    lower.includes("/food/recipes")
  );
}

async function buildUrlQueue() {
  const urls = [];
  if (URL_FILE) urls.push(...(await readUrlFile(URL_FILE)));
  if (SITEMAP_URL) urls.push(...(await fetchSitemapUrls(SITEMAP_URL)));
  if (WP_BASE) urls.push(...(await fetchWordpressUrls()));

  const deduped = unique(urls);
  const filtered = deduped.filter((url) => isProbablyRecipeUrl(url));
  return filtered.length > 0 ? filtered : deduped;
}

async function scrapeOne(sourceUrl, ingredientCache) {
  const { html, url: finalUrl, status } = await fetchSourcePage(sourceUrl, { userAgent: USER_AGENT });
  if (status >= 400) {
    throw new Error(`fetch failed: ${status}`);
  }

  const snapshot = extractHostedRecipeSnapshot(html, finalUrl, { publisherName: SOURCE_NAME });
  if (!snapshot.title || snapshot.ingredients.length < 3 || snapshot.instructions.length < 2) {
    return { status: "skipped", reason: "missing recipe json-ld" };
  }

  let aiPayload = null;
  if (!SKIP_AI) {
    try {
      const normalizationInput = buildNormalizationInputFromSnapshot(snapshot, {
        title: snapshot.title,
        publisherName: snapshot.publisherName ?? SOURCE_NAME,
        sourceUrl: snapshot.canonicalUrl ?? finalUrl,
        qualityScore: inferQualityScore(snapshot)
      });
      aiPayload = await callInternalFunction("recipe-source-normalize", {
        sourceHtml: normalizationInput,
        sourceUrl: snapshot.canonicalUrl ?? finalUrl,
        sourceName: SOURCE_NAME
      });
    } catch (error) {
      console.log(
        `[scrape] AI normalization fallback for ${snapshot.title}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  const title = cleanText(aiPayload?.title) || snapshot.title;
  const sourceCategory = cleanText(aiPayload?.source_category) || snapshot.recipeCategory?.[0] || null;
  const sourceArea = cleanText(aiPayload?.source_area) || snapshot.recipeCuisine || null;
  const dishTypeTags = unique((aiPayload?.dish_type_tags ?? []).map(normalizeTag));
  const goalTags = unique((aiPayload?.goal_tags ?? []).map(normalizeTag));
  const cuisineTags = unique([normalizeTag(sourceArea), ...(aiPayload?.cuisine_tags ?? []).map(normalizeTag)]);
  const dietaryTags = unique((aiPayload?.dietary_tags ?? []).map(normalizeTag));
  const equipmentTags = unique((aiPayload?.equipment_tags ?? []).map(normalizeTag));
  const mealRole = ["lunch", "dinner", "either"].includes(aiPayload?.meal_role) ? aiPayload.meal_role : "either";
  const fitScores = inferFitScores(mealRole, snapshot);

  const hostedStatus = deriveHostedContentStatus(snapshot);
  const qualityScore = inferQualityScore(snapshot);

  const normalized = {
    title,
    summary: cleanText(aiPayload?.summary) || snapshot.summary || null,
    sourceUrl: snapshot.canonicalUrl ?? finalUrl,
    sourceName: cleanText(snapshot.publisherName) || SOURCE_NAME,
    imageUrl: snapshot.imageUrl || null,
    sourceCategory,
    sourceArea,
    servingsDefault: typeof aiPayload?.servings_default === "number" ? aiPayload.servings_default : null,
    prepTimeMinutes: Number.isInteger(snapshot.prepTimeMinutes) ? snapshot.prepTimeMinutes : null,
    cookTimeMinutes: Number.isInteger(snapshot.cookTimeMinutes) ? snapshot.cookTimeMinutes : null,
    totalTimeMinutes: Number.isInteger(snapshot.totalTimeMinutes) ? snapshot.totalTimeMinutes : null,
    mealRole,
    batchFriendly: Boolean(aiPayload?.batch_friendly ?? false),
    mealPrepScore: typeof aiPayload?.meal_prep_score === "number" ? aiPayload.meal_prep_score : inferMealPrepScore(snapshot),
    lunchFitScore: typeof aiPayload?.lunch_fit_score === "number" ? aiPayload.lunch_fit_score : fitScores.lunch,
    dinnerFitScore: typeof aiPayload?.dinner_fit_score === "number" ? aiPayload.dinner_fit_score : fitScores.dinner,
    maxRepeatUses: typeof aiPayload?.max_repeat_uses === "number" ? aiPayload.max_repeat_uses : 3,
    cuisineTags,
    dietaryTags,
    dishTypeTags,
    goalTags,
    equipmentTags,
    isSelectable: hostedStatus === "hosted_snapshot",
    hostedContentStatus: hostedStatus,
    qualityScore,
    qualityScoreSource: "scrape_heuristic",
    sourceRatingValue: snapshot.ratingValue,
    sourceRatingCount: snapshot.ratingCount,
    sourceRatingScale: snapshot.ratingScale,
    publisherName: snapshot.publisherName,
    publisherUrl: null,
    contentSource: `scrape_${SOURCE_KEY}`,
    authorName: snapshot.authorName,
    attributionText: snapshot.publisherName ? `Recipe data from ${snapshot.publisherName}` : "Recipe data from source",
    yieldText: snapshot.yieldText,
    timeText: snapshot.timeText,
    heroDescription: snapshot.summary ?? null,
    ingredientGroups: [{ name: "Ingredients", items: snapshot.ingredients }],
    instructionSteps: snapshot.instructions,
    equipmentItems: snapshot.equipment,
    storageNotes: null,
    rawSchema: snapshot.rawSchema
  };

  if (DRY_RUN) {
    return { status: "dry_run", snapshot: normalized };
  }

  const sourceId = await upsertRecipeSource(normalized.sourceUrl, normalized.sourceName);
  const recipeId = await upsertRecipeRow(sourceId, normalized, null);
  await upsertRecipeContent(recipeId, normalized);
  await replaceRecipeIngredients(recipeId, snapshot.ingredients, ingredientCache);

  return { status: "imported", recipeId, title: normalized.title, url: normalized.sourceUrl };
}

async function runQueue(items, concurrency, handler) {
  const pending = items.slice();
  const results = [];

  async function worker(workerId) {
    while (pending.length > 0) {
      const item = pending.shift();
      if (!item) return;
      try {
        const result = await handler(item);
        results.push({ item, ok: true, result });
      } catch (error) {
        results.push({
          item,
          ok: false,
          error: error instanceof Error ? error.message : String(error),
          workerId
        });
      }
      await sleep(120);
    }
  }

  await Promise.all(Array.from({ length: concurrency }).map((_, index) => worker(index + 1)));
  return results;
}

async function main() {
  if (FLAGS.help || FLAGS.h) {
    printHelp();
    return;
  }

  if (!SITEMAP_URL && !URL_FILE && !WP_BASE) {
    throw new Error("Provide --sitemap <url>, --url-file <path>, and/or --wp-base <url>");
  }

  const urlQueue = await buildUrlQueue();
  console.log(
    `[scrape] source=${SOURCE_NAME}/${SOURCE_KEY} urls=${urlQueue.length} limit=${LIMIT} concurrency=${CONCURRENCY} dry_run=${DRY_RUN}`
  );

  const ingredientCache = await loadNormalizedIngredientCache();
  const toProcess = urlQueue.slice(0, LIMIT);

  const results = await runQueue(toProcess, CONCURRENCY, (url) => scrapeOne(url, ingredientCache));

  const imported = results.filter((row) => row.ok && row.result?.status === "imported").length;
  const skipped = results.filter((row) => row.ok && row.result?.status === "skipped").length;
  const failed = results.filter((row) => !row.ok).length;

  console.log(`[scrape] done imported=${imported} skipped=${skipped} failed=${failed}`);
  if (failed > 0) {
    const sample = results.filter((row) => !row.ok).slice(0, 5);
    for (const row of sample) {
      console.log(`[scrape] fail url=${row.item} err=${row.error}`);
    }
    process.exitCode = 1;
  }
}

await main();
