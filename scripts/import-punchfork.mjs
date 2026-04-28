import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { drainEmbeddingQueue } from "./_shared/embedding-queue.mjs";
import { buildNormalizationInputFromSnapshot, deriveHostedContentStatus, extractHostedRecipeSnapshot, fetchSourcePage } from "./_shared/recipe-scrape.mjs";
import { getProjectRoot, parseCliArgs, requireEnv, resolveEnv } from "./_shared/env.mjs";

const GOAL_TAGS = new Set([
  "high-protein",
  "muscle-gain",
  "meal-prep",
  "quick",
  "budget",
  "family-friendly",
  "fiber-forward",
  "lower-carb"
]);

const DEFAULT_QUERY_ROWS = [
  { query: "high protein chicken dinner", intentTag: "high-protein" },
  { query: "meal prep chicken bowls", intentTag: "meal-prep" },
  { query: "ground turkey dinner", intentTag: "high-protein" },
  { query: "salmon dinner", intentTag: "high-protein" },
  { query: "budget dinner", intentTag: "budget" },
  { query: "family dinner", intentTag: "family-friendly" },
  { query: "vegetarian dinner", intentTag: "fiber-forward" },
  { query: "tofu stir fry", intentTag: "lower-carb" },
  { query: "chicken soup", intentTag: "meal-prep" },
  { query: "beef tacos", intentTag: "family-friendly" },
  { query: "pasta dinner", intentTag: "family-friendly" },
  { query: "sheet pan chicken", intentTag: "quick" },
  { query: "rice bowl dinner", intentTag: "meal-prep" },
  { query: "bean chili", intentTag: "fiber-forward" },
  { query: "shrimp dinner", intentTag: "quick" },
  { query: "curry dinner", intentTag: "meal-prep" }
];

const FRACTION_MAP = {
  "¼": "1/4",
  "½": "1/2",
  "¾": "3/4",
  "⅐": "1/7",
  "⅑": "1/9",
  "⅒": "1/10",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅕": "1/5",
  "⅖": "2/5",
  "⅗": "3/5",
  "⅘": "4/5",
  "⅙": "1/6",
  "⅚": "5/6",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8"
};

const UNIT_MAP = {
  g: { display: "g", baseUnit: "g", multiplier: 1, kind: "mass" },
  gram: { display: "g", baseUnit: "g", multiplier: 1, kind: "mass" },
  grams: { display: "g", baseUnit: "g", multiplier: 1, kind: "mass" },
  kg: { display: "kg", baseUnit: "g", multiplier: 1000, kind: "mass" },
  kilogram: { display: "kg", baseUnit: "g", multiplier: 1000, kind: "mass" },
  kilograms: { display: "kg", baseUnit: "g", multiplier: 1000, kind: "mass" },
  oz: { display: "oz", baseUnit: "g", multiplier: 28.3495, kind: "mass" },
  ounce: { display: "oz", baseUnit: "g", multiplier: 28.3495, kind: "mass" },
  ounces: { display: "oz", baseUnit: "g", multiplier: 28.3495, kind: "mass" },
  lb: { display: "lb", baseUnit: "g", multiplier: 453.592, kind: "mass" },
  lbs: { display: "lb", baseUnit: "g", multiplier: 453.592, kind: "mass" },
  pound: { display: "lb", baseUnit: "g", multiplier: 453.592, kind: "mass" },
  pounds: { display: "lb", baseUnit: "g", multiplier: 453.592, kind: "mass" },
  ml: { display: "ml", baseUnit: "ml", multiplier: 1, kind: "volume" },
  milliliter: { display: "ml", baseUnit: "ml", multiplier: 1, kind: "volume" },
  milliliters: { display: "ml", baseUnit: "ml", multiplier: 1, kind: "volume" },
  l: { display: "l", baseUnit: "ml", multiplier: 1000, kind: "volume" },
  litre: { display: "l", baseUnit: "ml", multiplier: 1000, kind: "volume" },
  litres: { display: "l", baseUnit: "ml", multiplier: 1000, kind: "volume" },
  liter: { display: "l", baseUnit: "ml", multiplier: 1000, kind: "volume" },
  liters: { display: "l", baseUnit: "ml", multiplier: 1000, kind: "volume" },
  tsp: { display: "tsp", baseUnit: "ml", multiplier: 4.92892, kind: "volume" },
  tsps: { display: "tsp", baseUnit: "ml", multiplier: 4.92892, kind: "volume" },
  teaspoon: { display: "tsp", baseUnit: "ml", multiplier: 4.92892, kind: "volume" },
  teaspoons: { display: "tsp", baseUnit: "ml", multiplier: 4.92892, kind: "volume" },
  tbsp: { display: "tbsp", baseUnit: "ml", multiplier: 14.7868, kind: "volume" },
  tbs: { display: "tbsp", baseUnit: "ml", multiplier: 14.7868, kind: "volume" },
  tablespoon: { display: "tbsp", baseUnit: "ml", multiplier: 14.7868, kind: "volume" },
  tablespoons: { display: "tbsp", baseUnit: "ml", multiplier: 14.7868, kind: "volume" },
  cup: { display: "cup", baseUnit: "ml", multiplier: 240, kind: "volume" },
  cups: { display: "cup", baseUnit: "ml", multiplier: 240, kind: "volume" },
  clove: { display: "clove", baseUnit: "piece", multiplier: 1, kind: "count" },
  cloves: { display: "clove", baseUnit: "piece", multiplier: 1, kind: "count" },
  can: { display: "can", baseUnit: "piece", multiplier: 1, kind: "count" },
  cans: { display: "can", baseUnit: "piece", multiplier: 1, kind: "count" },
  bunch: { display: "bunch", baseUnit: "piece", multiplier: 1, kind: "count" },
  bunches: { display: "bunch", baseUnit: "piece", multiplier: 1, kind: "count" },
  slice: { display: "slice", baseUnit: "piece", multiplier: 1, kind: "count" },
  slices: { display: "slice", baseUnit: "piece", multiplier: 1, kind: "count" },
  fillet: { display: "fillet", baseUnit: "piece", multiplier: 1, kind: "count" },
  fillets: { display: "fillet", baseUnit: "piece", multiplier: 1, kind: "count" },
  breast: { display: "breast", baseUnit: "piece", multiplier: 1, kind: "count" },
  breasts: { display: "breast", baseUnit: "piece", multiplier: 1, kind: "count" },
  whole: { display: "whole", baseUnit: "piece", multiplier: 1, kind: "count" }
};

const BASELINE_STAPLES = new Set([
  "salt",
  "black pepper",
  "pepper",
  "water",
  "olive oil",
  "vegetable oil",
  "canola oil",
  "butter",
  "flour",
  "sugar"
]);

const PROJECT_ROOT = getProjectRoot();
const FLAGS = parseCliArgs(process.argv.slice(2));
const SUPABASE_URL = requireEnv("SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const PUNCHFORK_API_KEY = requireEnv("PUNCHFORK_API_KEY");
const MAX_RECIPES = FLAGS.limit ? Number(FLAGS.limit) : 80;
const PER_QUERY_LIMIT = Math.max(1, Math.min(35, Number(FLAGS["per-query-limit"] ?? 10)));
const CONCURRENCY = Math.max(1, Number(FLAGS.concurrency ?? resolveEnv("PUNCHFORK_IMPORT_CONCURRENCY") ?? 2));
const MIN_RATING = Number(FLAGS["min-rating"] ?? resolveEnv("PUNCHFORK_MIN_RATING") ?? 78);
const SORT = String(FLAGS.sort ?? "top").trim().toLowerCase();
const DRY_RUN = Boolean(FLAGS["dry-run"]);
const SKIP_AI = Boolean(FLAGS["skip-ai"]);
const SKIP_EMBEDDINGS = Boolean(FLAGS["skip-embeddings"]);
const SKIP_SCRAPE = Boolean(FLAGS["skip-scrape"]);
const DRAIN_EMBEDDINGS = !SKIP_EMBEDDINGS && !Boolean(FLAGS["no-drain-embeddings"]);
const EMBEDDING_DRAIN_MAX_RUNS = Math.max(1, Number(FLAGS["embedding-drain-max-runs"] ?? 120));
const EMBEDDING_DRAIN_MAX_JOBS = Math.max(1, Number(FLAGS["embedding-drain-max-jobs"] ?? 12));
const EMBEDDING_DRAIN_SLEEP_MS = Math.max(0, Number(FLAGS["embedding-drain-sleep-ms"] ?? 400));
const USER_AGENT = String(FLAGS["user-agent"] ?? resolveEnv("ZERO_SHELF_IMPORT_USER_AGENT") ?? "").trim() || undefined;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const functionsBaseUrl = `${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1`;

function nowStamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function log(message) {
  console.log(`[import] ${message}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalizeFractionText(value) {
  let text = cleanText(value);
  for (const [key, mapped] of Object.entries(FRACTION_MAP)) {
    text = text.replaceAll(key, ` ${mapped} `);
  }
  return cleanText(text);
}

function parseNumberish(token) {
  const text = token.trim();
  if (!text) {
    return null;
  }

  if (/^\d+\s+\d+\/\d+$/.test(text)) {
    const [whole, fraction] = text.split(/\s+/);
    const [numerator, denominator] = fraction.split("/").map(Number);
    return denominator ? Number(whole) + numerator / denominator : Number(whole);
  }

  if (/^\d+\/\d+$/.test(text)) {
    const [numerator, denominator] = text.split("/").map(Number);
    return denominator ? numerator / denominator : null;
  }

  if (/^\d+(\.\d+)?-\d+(\.\d+)?$/.test(text)) {
    const [left, right] = text.split("-").map(Number);
    return (left + right) / 2;
  }

  const numeric = Number(text);
  return Number.isFinite(numeric) ? numeric : null;
}

function parseMeasure(measureText) {
  const original = cleanText(measureText);
  if (!original) {
    return {
      quantityValue: null,
      quantityUnit: null,
      normalizedQuantityBase: null,
      normalizedBaseUnit: null,
      packageUnitKind: null
    };
  }

  const lowered = normalizeFractionText(original.toLowerCase())
    .replace(/-/g, " ")
    .replace(/\bof\b/g, " ")
    .replace(/\s+/g, " ");

  const compactMatch = lowered.match(/^(\d+(?:\.\d+)?|\d+\/\d+|\d+\s+\d+\/\d+)\s*([a-z]+)\b/);
  let quantityValue = null;
  let unitToken = null;

  if (compactMatch) {
    quantityValue = parseNumberish(compactMatch[1]);
    unitToken = compactMatch[2];
  } else {
    const parts = lowered.split(" ");
    const numberParts = [];
    while (parts.length > 0) {
      const joined = [...numberParts, parts[0]].join(" ");
      const parsed = parseNumberish(joined);
      if (parsed == null) {
        break;
      }
      numberParts.push(parts.shift());
      quantityValue = parsed;
    }

    if (parts.length > 0) {
      unitToken = parts[0];
    }
  }

  const unit = unitToken ? UNIT_MAP[unitToken] : null;
  return {
    quantityValue,
    quantityUnit: unit?.display ?? (quantityValue != null && unitToken ? unitToken : null),
    normalizedQuantityBase: quantityValue != null && unit ? Number((quantityValue * unit.multiplier).toFixed(4)) : null,
    normalizedBaseUnit: unit?.baseUnit ?? null,
    packageUnitKind: unit?.kind ?? null
  };
}

function singularize(word) {
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.endsWith("oes")) return word.slice(0, -2);
  if (word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function canonicalizeIngredientName(name) {
  return cleanText(name)
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9\s/-]/g, " ")
    .split(/\s+/)
    .map((token) => singularize(token))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferIngredientFamily(canonicalName) {
  const lowered = canonicalName.toLowerCase();
  if (/(chicken|beef|pork|lamb|goat|turkey|bacon|sausage|ham)/.test(lowered)) return "protein";
  if (/(salmon|prawn|shrimp|fish|tuna|cod|seafood)/.test(lowered)) return "seafood";
  if (/(onion|garlic|shallot|scallion)/.test(lowered)) return "allium";
  if (/(rice|pasta|noodle|bread|flour|tortilla|potato)/.test(lowered)) return "carb";
  if (/(bean|lentil|chickpea|pea)/.test(lowered)) return "legume";
  if (/(milk|cream|cheese|butter|yogurt)/.test(lowered)) return "dairy";
  if (/(cilantro|parsley|basil|mint|dill|oregano|thyme|rosemary)/.test(lowered)) return "herb";
  if (/(broth|stock|water|vinegar|soy sauce|hot sauce|oil|juice)/.test(lowered)) return "liquid";
  return null;
}

function inferMealRole(title, category, dishTypeTags) {
  const lowered = `${title} ${category} ${dishTypeTags.join(" ")}`.toLowerCase();
  if (/(salad|sandwich|wrap|soup)/.test(lowered)) return "lunch";
  if (/(curry|roast|stew|chili|casserole|lasagna|pie|pasta|skillet|bake)/.test(lowered)) return "dinner";
  return "either";
}

function inferDishTypeTags(title, category, instructions) {
  const lowered = `${title} ${category} ${instructions}`.toLowerCase();
  const tags = new Set();
  if (/(soup|broth|gazpacho)/.test(lowered)) tags.add("soup");
  if (/(salad)/.test(lowered)) tags.add("salad");
  if (/(bowl)/.test(lowered)) tags.add("bowl");
  if (/(sandwich|burger)/.test(lowered)) tags.add("sandwich");
  if (/(wrap|roll)/.test(lowered)) tags.add("wrap");
  if (/(pasta|spaghetti|lasagna|macaroni|linguine|penne)/.test(lowered)) tags.add("pasta");
  if (/(curry)/.test(lowered)) tags.add("curry");
  if (/(stir fry|stir-fry)/.test(lowered)) tags.add("stir-fry");
  if (/(stew|chili)/.test(lowered)) tags.add("stew");
  if (/(casserole|bake|gratin)/.test(lowered)) tags.add("casserole");
  if (/(taco|quesadilla|fajita)/.test(lowered)) tags.add("taco");
  if (tags.size === 0) tags.add("main-course");
  return [...tags].slice(0, 4);
}

function inferBatchFriendly(title, category, instructions) {
  const lowered = `${title} ${category} ${instructions}`.toLowerCase();
  return /(stew|chili|curry|casserole|lasagna|bake|soup|pie|rice|noodle|pasta)/.test(lowered);
}

function inferGoalTags({ title, category, instructions, ingredientNames, batchFriendly, queryIntentTag }) {
  const lowered = `${title} ${category} ${instructions}`.toLowerCase();
  const tags = new Set();

  if (batchFriendly) tags.add("meal-prep");
  if (queryIntentTag) tags.add(queryIntentTag);
  if (/(chicken|beef|pork|lamb|goat|turkey|egg|salmon|tuna|fish|shrimp|prawn)/.test(lowered)) tags.add("high-protein");
  if (tags.has("high-protein") && ingredientNames.some((name) => /(rice|pasta|noodle|potato|bread|tortilla)/.test(name))) tags.add("muscle-gain");
  if (ingredientNames.length <= 8 && !/(slow|simmer for 1 hour|bake for 45|marinate overnight)/.test(lowered)) tags.add("quick");
  if (!/(salmon|prawn|shrimp|lamb|steak)/.test(lowered) && ingredientNames.length <= 10) tags.add("budget");
  if (!/(ghost pepper|scotch bonnet|habanero|tripe|liver|kidney)/.test(lowered)) tags.add("family-friendly");
  if (ingredientNames.some((name) => /(bean|lentil|chickpea|pea|cabbage|broccoli|spinach|kale)/.test(name))) tags.add("fiber-forward");
  if (!ingredientNames.some((name) => /(rice|pasta|noodle|potato|bread|tortilla|flour)/.test(name))) tags.add("lower-carb");

  return [...tags].filter((tag) => GOAL_TAGS.has(tag)).slice(0, 4);
}

function inferMealPrepScore({ batchFriendly, dishTypeTags, ingredientCount }) {
  let score = 0.42;
  if (batchFriendly) score += 0.28;
  if (dishTypeTags.some((tag) => ["soup", "stew", "casserole", "pasta", "bowl"].includes(tag))) score += 0.12;
  if (ingredientCount >= 8) score += 0.06;
  return Number(clamp(score, 0.2, 0.95).toFixed(4));
}

function inferFitScores(mealRole, dishTypeTags) {
  if (mealRole === "lunch") return { lunch: 0.82, dinner: 0.46 };
  if (mealRole === "dinner") return { lunch: 0.46, dinner: 0.82 };
  if (dishTypeTags.some((tag) => ["salad", "soup", "sandwich", "wrap"].includes(tag))) return { lunch: 0.72, dinner: 0.58 };
  return { lunch: 0.58, dinner: 0.74 };
}

function inferMaxRepeatUses(batchFriendly, dishTypeTags) {
  if (batchFriendly || dishTypeTags.some((tag) => ["soup", "stew", "casserole", "pasta", "bowl"].includes(tag))) {
    return 3;
  }
  return 2;
}

function normalizeGoalTags(tags) {
  return unique((tags ?? []).map((tag) => cleanText(tag).toLowerCase()).filter((tag) => GOAL_TAGS.has(tag)));
}

function parseTimePhraseToMinutes(value) {
  const text = cleanText(value).toLowerCase();
  if (!text) {
    return null;
  }

  const hourMatch = text.match(/(\d+(?:\.\d+)?)\s*h/);
  const minuteMatch = text.match(/(\d+(?:\.\d+)?)\s*m/);
  const hours = hourMatch ? Number(hourMatch[1]) : 0;
  const minutes = minuteMatch ? Number(minuteMatch[1]) : 0;
  const total = Math.round(hours * 60 + minutes);
  return total > 0 ? total : null;
}

function fallbackSummary(text) {
  const firstSentence = cleanText(text).split(/(?<=[.!?])\s+/)[0];
  return firstSentence ? firstSentence.slice(0, 180) : null;
}

function parsePublisherName(recipe) {
  return cleanText(recipe.publisher?.name ?? recipe.publisher?.handle ?? "unknown");
}

function parseSourceDomain(sourceUrl) {
  try {
    return new URL(sourceUrl).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

function chooseImageUrl(recipe, snapshot) {
  return (
    snapshot.imageUrl ??
    recipe.thumbnails?.["830m"] ??
    recipe.thumbnails?.["640m"] ??
    recipe.thumbnails?.["500x500"] ??
    recipe.image ??
    null
  );
}

function deriveIngredientPairs(snapshot, recipe) {
  const pairs = [];
  const structuredIngredients = snapshot.ingredients.length > 0
    ? snapshot.ingredients.map((entry, index) => {
        const text = cleanText(entry);
        const match = text.match(/^((?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)(?:\s+[a-zA-Z]+){0,3})\s+(.+)$/);
        if (match) {
          return {
            position: index + 1,
            ingredientName: cleanText(match[2]),
            measureText: cleanText(match[1]),
            rawText: text,
            optional: /\boptional\b/i.test(text)
          };
        }

        return {
          position: index + 1,
          ingredientName: text,
          measureText: "",
          rawText: text,
          optional: /\boptional\b/i.test(text)
        };
      })
    : [];

  if (structuredIngredients.length > 0) {
    return structuredIngredients;
  }

  for (let index = 0; index < recipe.ingredients.length; index += 1) {
    const ingredientName = cleanText(recipe.ingredients[index]);
    if (!ingredientName) {
      continue;
    }

    const measureText = cleanText(recipe.i_units?.[index] ?? "");
    pairs.push({
      position: pairs.length + 1,
      ingredientName,
      measureText,
      rawText: cleanText(`${measureText} ${ingredientName}`),
      optional: /\boptional\b/i.test(ingredientName)
    });
  }

  return pairs;
}

async function callInternalFunction(name, body) {
  const response = await fetch(`${functionsBaseUrl}/${name}`, {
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

async function punchforkFetchRecipes(query, limit, sort) {
  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
    sort
  });

  const response = await fetch(`https://api.punchfork.com/v2/recipes?${params.toString()}`, {
    headers: {
      Authorization: `Basic ${Buffer.from(`${PUNCHFORK_API_KEY}:`).toString("base64")}`
    }
  });

  if (!response.ok) {
    throw new Error(`Punchfork request failed: ${response.status} ${await response.text()}`);
  }

  const payload = await response.json();
  return Array.isArray(payload.data) ? payload.data : [];
}

async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const currentIndex = cursor;
      cursor += 1;
      results[currentIndex] = await worker(items[currentIndex], currentIndex);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

async function loadNormalizedIngredientCache() {
  const { data, error } = await supabase
    .schema("catalog")
    .from("normalized_ingredients")
    .select("id, canonical_name, display_name");

  if (error) {
    throw new Error(error.message);
  }

  const cache = new Map();
  for (const row of data ?? []) {
    cache.set(cleanText(row.canonical_name).toLowerCase(), row.id);
    cache.set(cleanText(row.display_name).toLowerCase(), row.id);
  }
  return cache;
}

async function ensureNormalizedIngredient(cache, ingredientName, packageUnitKind) {
  const canonicalName = canonicalizeIngredientName(ingredientName);
  const existingId = cache.get(canonicalName) ?? cache.get(cleanText(ingredientName).toLowerCase());
  if (existingId) {
    return existingId;
  }

  const payload = {
    canonical_name: canonicalName,
    display_name: cleanText(ingredientName),
    ingredient_family: inferIngredientFamily(canonicalName),
    package_unit_kind: packageUnitKind
  };

  const { data, error } = await supabase
    .schema("catalog")
    .from("normalized_ingredients")
    .insert(payload)
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? `Unable to upsert normalized ingredient ${ingredientName}`);
  }

  cache.set(canonicalName, data.id);
  cache.set(cleanText(ingredientName).toLowerCase(), data.id);
  return data.id;
}

async function upsertRecipeSource(sourceUrl, sourceName) {
  const payload = {
    source_name: sourceName,
    source_domain: parseSourceDomain(sourceUrl),
    source_url: sourceUrl,
    canonical_url: sourceUrl,
    status: "active",
    last_http_status: 200,
    last_checked_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .schema("catalog")
    .from("recipe_sources")
    .upsert(payload, { onConflict: "source_url" })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to upsert recipe source");
  }

  return data.id;
}

async function fetchExistingRecipeId(sourceUrl) {
  const { data, error } = await supabase
    .schema("catalog")
    .from("recipes")
    .select("id")
    .eq("source_url", sourceUrl)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data?.id ?? null;
}

async function upsertRecipeRow(sourceId, normalizedRecipe, existingRecipeId) {
  const payload = {
    source_id: sourceId,
    title: normalizedRecipe.title,
    summary: normalizedRecipe.summary,
    image_url: normalizedRecipe.imageUrl,
    source_url: normalizedRecipe.sourceUrl,
    source_name: normalizedRecipe.sourceName,
    publisher_name: normalizedRecipe.publisherName,
    publisher_url: normalizedRecipe.publisherUrl,
    source_category: normalizedRecipe.sourceCategory,
    source_area: normalizedRecipe.sourceArea,
    servings_default: normalizedRecipe.servingsDefault,
    prep_time_minutes: normalizedRecipe.prepTimeMinutes,
    cook_time_minutes: normalizedRecipe.cookTimeMinutes,
    total_time_minutes: normalizedRecipe.totalTimeMinutes,
    meal_role: normalizedRecipe.mealRole,
    batch_friendly: normalizedRecipe.batchFriendly,
    meal_prep_score: normalizedRecipe.mealPrepScore,
    lunch_fit_score: normalizedRecipe.lunchFitScore,
    dinner_fit_score: normalizedRecipe.dinnerFitScore,
    max_repeat_uses: normalizedRecipe.maxRepeatUses,
    cuisine_tags: normalizedRecipe.cuisineTags,
    dietary_tags: normalizedRecipe.dietaryTags,
    dish_type_tags: normalizedRecipe.dishTypeTags,
    goal_tags: normalizedRecipe.goalTags,
    equipment_tags: normalizedRecipe.equipmentTags,
    quality_score: normalizedRecipe.qualityScore,
    quality_score_source: normalizedRecipe.qualityScoreSource,
    source_rating_value: normalizedRecipe.sourceRatingValue,
    source_rating_count: normalizedRecipe.sourceRatingCount,
    source_rating_scale: normalizedRecipe.sourceRatingScale,
    hosted_content_status: normalizedRecipe.hostedContentStatus,
    is_selectable: true
  };

  if (existingRecipeId) {
    const { data, error } = await supabase
      .schema("catalog")
      .from("recipes")
      .update(payload)
      .eq("id", existingRecipeId)
      .select("id")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Unable to update recipe");
    }

    return { id: data.id, status: "updated" };
  }

  const { data, error } = await supabase
    .schema("catalog")
    .from("recipes")
    .insert(payload)
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to insert recipe");
  }

  return { id: data.id, status: "imported" };
}

async function upsertRecipeContent(recipeId, normalizedRecipe) {
  const payload = {
    recipe_id: recipeId,
    content_status: normalizedRecipe.hostedContentStatus,
    content_source: normalizedRecipe.content.contentSource ?? "punchfork+scrape",
    author_name: normalizedRecipe.content.authorName,
    attribution_text: normalizedRecipe.content.attributionText,
    yield_text: normalizedRecipe.content.yieldText,
    time_text: normalizedRecipe.content.timeText,
    hero_description: normalizedRecipe.content.heroDescription,
    ingredient_groups: normalizedRecipe.content.ingredientGroups,
    instruction_steps: normalizedRecipe.content.instructions,
    equipment_items: normalizedRecipe.content.equipment,
    storage_notes: normalizedRecipe.content.storageNotes,
    raw_schema: normalizedRecipe.content.rawSchema,
    fetched_at: new Date().toISOString()
  };

  const { error } = await supabase
    .schema("catalog")
    .from("recipe_contents")
    .upsert(payload, { onConflict: "recipe_id" });

  if (error) {
    throw new Error(error.message);
  }
}

async function replaceRecipeIngredients(recipeId, ingredientPairs, ingredientCache) {
  const { error: deleteError } = await supabase
    .schema("catalog")
    .from("recipe_ingredients")
    .delete()
    .eq("recipe_id", recipeId);

  if (deleteError) {
    throw new Error(deleteError.message);
  }

  const rows = [];
  for (const pair of ingredientPairs) {
    const measure = parseMeasure(pair.measureText);
    const normalizedIngredientId = await ensureNormalizedIngredient(ingredientCache, pair.ingredientName, measure.packageUnitKind);

    rows.push({
      recipe_id: recipeId,
      position: pair.position,
      raw_text: pair.rawText,
      normalized_ingredient_id: normalizedIngredientId,
      quantity_value: measure.quantityValue,
      quantity_unit: measure.quantityUnit,
      normalized_quantity_base: measure.normalizedQuantityBase,
      normalized_base_unit: measure.normalizedBaseUnit,
      optional: pair.optional,
      pantry_staple_candidate: BASELINE_STAPLES.has(canonicalizeIngredientName(pair.ingredientName))
    });
  }

  const { error: insertError } = await supabase
    .schema("catalog")
    .from("recipe_ingredients")
    .insert(rows);

  if (insertError) {
    throw new Error(insertError.message);
  }
}

async function createImportRun(configJson) {
  if (DRY_RUN) {
    return null;
  }

  const { data, error } = await supabase
    .schema("ops")
    .from("recipe_import_runs")
    .insert({
      source_name: "Punchfork",
      source_key: "punchfork",
      status: "running",
      initiated_by: "manual_cli",
      config_json: configJson
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to create import run");
  }

  return data.id;
}

async function logImportItem(runId, payload) {
  if (!runId || DRY_RUN) {
    return;
  }

  await supabase
    .schema("ops")
    .from("recipe_import_run_items")
    .upsert(payload, { onConflict: "run_id,external_recipe_id" });
}

async function finalizeImportRun(runId, status, statsJson, notes = null) {
  if (!runId || DRY_RUN) {
    return;
  }

  await supabase
    .schema("ops")
    .from("recipe_import_runs")
    .update({
      status,
      stats_json: statsJson,
      notes,
      finished_at: new Date().toISOString()
    })
    .eq("id", runId);
}

function mergeNormalizedRecipe({ recipe, snapshot, ingredientPairs, aiPayload, queryIntentTag }) {
  const sourceUrl = snapshot.canonicalUrl ?? recipe.url;
  const sourceCategory = cleanText(aiPayload?.source_category) || snapshot.recipeCategory[0] || null;
  const sourceArea = cleanText(aiPayload?.source_area) || snapshot.recipeCuisine || null;
  const instructionsText = snapshot.instructions.map((step) => step.text).join(" ");
  const title = cleanText(aiPayload?.title) || snapshot.title || cleanText(recipe.title);
  const dishTypeTags = unique([
    ...(aiPayload?.dish_type_tags ?? []).map((tag) => cleanText(tag).toLowerCase()),
    ...inferDishTypeTags(title, sourceCategory ?? "", instructionsText)
  ]);
  const batchFriendly = Boolean(aiPayload?.batch_friendly ?? inferBatchFriendly(title, sourceCategory ?? "", instructionsText));
  const goalTags = unique([
    ...normalizeGoalTags(aiPayload?.goal_tags ?? []),
    ...inferGoalTags({
      title,
      category: sourceCategory ?? "",
      instructions: instructionsText,
      ingredientNames: ingredientPairs.map((pair) => canonicalizeIngredientName(pair.ingredientName)),
      batchFriendly,
      queryIntentTag
    })
  ]);
  const mealRole =
    aiPayload?.meal_role && ["lunch", "dinner", "either"].includes(aiPayload.meal_role)
      ? aiPayload.meal_role
      : inferMealRole(title, sourceCategory ?? "", dishTypeTags);
  const fitScores = inferFitScores(mealRole, dishTypeTags);
  const mealPrepScore = inferMealPrepScore({
    batchFriendly,
    dishTypeTags,
    ingredientCount: ingredientPairs.length
  });
  const hostedContentStatus = deriveHostedContentStatus(snapshot);
  const ingredientGroups = [
    {
      title: "Ingredients",
      items: ingredientPairs.map((pair) => pair.rawText)
    }
  ];

  return {
    title,
    summary: cleanText(aiPayload?.summary) || snapshot.summary || fallbackSummary(instructionsText),
    sourceName: snapshot.publisherName || parsePublisherName(recipe),
    publisherName: snapshot.publisherName || parsePublisherName(recipe),
    publisherUrl: sourceUrl,
    sourceUrl,
    imageUrl: chooseImageUrl(recipe, snapshot),
    sourceCategory,
    sourceArea,
    servingsDefault: typeof aiPayload?.servings_default === "number" ? aiPayload.servings_default : null,
    prepTimeMinutes: Number.isInteger(aiPayload?.prep_time_minutes) ? aiPayload.prep_time_minutes : snapshot.prepTimeMinutes,
    cookTimeMinutes: Number.isInteger(aiPayload?.cook_time_minutes) ? aiPayload.cook_time_minutes : snapshot.cookTimeMinutes,
    totalTimeMinutes:
      Number.isInteger(aiPayload?.total_time_minutes)
        ? aiPayload.total_time_minutes
        : snapshot.totalTimeMinutes ?? parseTimePhraseToMinutes(recipe.time_phrase),
    mealRole,
    batchFriendly,
    mealPrepScore,
    lunchFitScore: fitScores.lunch,
    dinnerFitScore: fitScores.dinner,
    maxRepeatUses: inferMaxRepeatUses(batchFriendly, dishTypeTags),
    cuisineTags: unique([sourceArea?.toLowerCase() ?? null, ...(aiPayload?.cuisine_tags ?? []).map((tag) => cleanText(tag).toLowerCase())]),
    dietaryTags: unique([
      ...(aiPayload?.dietary_tags ?? []).map((tag) => cleanText(tag).toLowerCase()),
      ...((recipe.diet_phrases ?? []).map((tag) => cleanText(tag).toLowerCase()))
    ]),
    dishTypeTags,
    goalTags,
    equipmentTags: unique([
      ...(aiPayload?.equipment_tags ?? []).map((tag) => cleanText(tag).toLowerCase()),
      ...snapshot.equipment.map((tag) => cleanText(tag).toLowerCase())
    ]),
    qualityScore: typeof recipe.rating === "number" ? Number(recipe.rating.toFixed(4)) : null,
    qualityScoreSource: "punchfork",
    sourceRatingValue: snapshot.ratingValue,
    sourceRatingCount: snapshot.ratingCount,
    sourceRatingScale: snapshot.ratingScale,
    hostedContentStatus,
    content: {
      contentSource: SKIP_SCRAPE ? "punchfork" : "punchfork+scrape",
      authorName: snapshot.authorName,
      attributionText: `Hosted snapshot from ${snapshot.publisherName || parsePublisherName(recipe)}. Keep the original source linked in the app.`,
      yieldText: snapshot.yieldText || recipe.yield_phrase || null,
      timeText: snapshot.timeText || cleanText(recipe.time_phrase) || null,
      heroDescription: snapshot.summary || null,
      ingredientGroups,
      instructions: snapshot.instructions,
      equipment: snapshot.equipment,
      storageNotes: null,
      rawSchema: {
        punchfork: recipe,
        scraped: snapshot.rawSchema
      }
    }
  };
}

function dedupeRecipes(rows) {
  const seen = new Set();
  const deduped = [];
  for (const row of rows) {
    const key = cleanText(row.url).toLowerCase();
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    deduped.push(row);
  }
  return deduped;
}

async function buildImportPool() {
  const queryRows = FLAGS.query
    ? [{ query: String(FLAGS.query).trim(), intentTag: String(FLAGS.intent ?? "").trim().toLowerCase() || null }]
    : DEFAULT_QUERY_ROWS;

  const fetched = [];
  for (const queryRow of queryRows) {
    log(`Fetching Punchfork query: ${queryRow.query}`);
    const results = await punchforkFetchRecipes(queryRow.query, PER_QUERY_LIMIT, SORT);
    fetched.push(...results.map((recipe) => ({ ...recipe, _query: queryRow.query, _intentTag: queryRow.intentTag })));
    await sleep(120);
  }

  return dedupeRecipes(
    fetched.filter((recipe) => typeof recipe.rating === "number" && recipe.rating >= MIN_RATING && cleanText(recipe.url))
  ).slice(0, MAX_RECIPES);
}

async function processRecipe(recipe, runId, ingredientCache) {
  const publisherName = parsePublisherName(recipe);
  const sourceUrl = cleanText(recipe.url);
  if (!sourceUrl) {
    return { status: "skipped", reason: "Missing source url", title: recipe.title };
  }

  let snapshot = {
    title: cleanText(recipe.title),
    summary: null,
    canonicalUrl: sourceUrl,
    imageUrl: chooseImageUrl(recipe, {}),
    authorName: null,
    publisherName,
    recipeCuisine: null,
    recipeCategory: [],
    keywords: [],
    suitableForDiet: [],
    yieldText: cleanText(recipe.yield_phrase) || null,
    timeText: cleanText(recipe.time_phrase) || null,
    prepTimeMinutes: null,
    cookTimeMinutes: null,
    totalTimeMinutes: parseTimePhraseToMinutes(recipe.time_phrase),
    ingredients: recipe.ingredients ?? [],
    instructions: [],
    equipment: [],
    ratingValue: null,
    ratingCount: null,
    ratingScale: null,
    rawSchema: {}
  };

  if (!SKIP_SCRAPE) {
    try {
      const sourcePage = await fetchSourcePage(sourceUrl, { userAgent: USER_AGENT });
      snapshot = extractHostedRecipeSnapshot(sourcePage.html, sourcePage.url, {
        title: cleanText(recipe.title),
        publisherName,
        imageUrl: chooseImageUrl(recipe, {}),
        yieldText: cleanText(recipe.yield_phrase) || null,
        timeText: cleanText(recipe.time_phrase) || null
      });
    } catch (error) {
      log(`Scrape fallback for ${recipe.title}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const ingredientPairs = deriveIngredientPairs(snapshot, recipe);
  if (ingredientPairs.length < 3) {
    const reason = "Recipe has fewer than 3 usable ingredients";
    await logImportItem(runId, {
      run_id: runId,
      external_recipe_id: cleanText(recipe.slug || recipe.url),
      source_url: sourceUrl,
      recipe_title: recipe.title,
      status: "skipped",
      notes: reason,
      payload_json: recipe
    });
    return { status: "skipped", reason, title: recipe.title };
  }

  let aiPayload = null;
  if (!SKIP_AI) {
    try {
      aiPayload = await callInternalFunction("recipe-source-normalize", {
        sourceHtml: buildNormalizationInputFromSnapshot(snapshot, {
          title: recipe.title,
          publisherName,
          sourceUrl,
          qualityScore: recipe.rating
        }),
        sourceUrl,
        sourceName: publisherName
      });
    } catch (error) {
      log(`AI normalization fallback for ${recipe.title}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const normalizedRecipe = mergeNormalizedRecipe({
    recipe,
    snapshot,
    ingredientPairs,
    aiPayload,
    queryIntentTag: recipe._intentTag ?? null
  });

  if (DRY_RUN) {
    return {
      status: "dry_run",
      sourceUrl,
      normalizedRecipe,
      ingredientPairs
    };
  }

  const sourceId = await upsertRecipeSource(sourceUrl, normalizedRecipe.sourceName);
  const existingRecipeId = await fetchExistingRecipeId(sourceUrl);
  const recipeResult = await upsertRecipeRow(sourceId, normalizedRecipe, existingRecipeId);
  await upsertRecipeContent(recipeResult.id, normalizedRecipe);
  await replaceRecipeIngredients(recipeResult.id, ingredientPairs, ingredientCache);

  await logImportItem(runId, {
    run_id: runId,
    external_recipe_id: cleanText(recipe.slug || recipe.url),
    source_url: sourceUrl,
    recipe_title: normalizedRecipe.title,
    status: recipeResult.status,
    recipe_id: recipeResult.id,
    payload_json: {
      punchfork: recipe,
      normalized: normalizedRecipe
    }
  });

  return {
    status: recipeResult.status,
    recipeId: recipeResult.id,
    title: normalizedRecipe.title,
    sourceUrl
  };
}

async function main() {
  const runConfig = {
    source: "punchfork",
    sort: SORT,
    limit: MAX_RECIPES,
    per_query_limit: PER_QUERY_LIMIT,
    min_rating: MIN_RATING,
    concurrency: CONCURRENCY,
    skip_ai: SKIP_AI,
    skip_embeddings: SKIP_EMBEDDINGS,
    drain_embeddings: DRAIN_EMBEDDINGS,
    skip_scrape: SKIP_SCRAPE,
    dry_run: DRY_RUN
  };

  log(`Starting Punchfork import with config ${JSON.stringify(runConfig)}`);
  const importPool = await buildImportPool();
  log(`Qualified recipes after rating filter: ${importPool.length}`);

  const runId = await createImportRun(runConfig);
  const ingredientCache = DRY_RUN ? new Map() : await loadNormalizedIngredientCache();
  const artifactRows = [];

  const results = await mapWithConcurrency(importPool, CONCURRENCY, async (recipe) => {
    try {
      const result = await processRecipe(recipe, runId, ingredientCache);
      artifactRows.push({
        title: recipe.title,
        url: recipe.url,
        rating: recipe.rating,
        result
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await logImportItem(runId, {
        run_id: runId,
        external_recipe_id: cleanText(recipe.slug || recipe.url),
        source_url: cleanText(recipe.url),
        recipe_title: recipe.title,
        status: "failed",
        notes: message,
        payload_json: recipe
      });
      artifactRows.push({
        title: recipe.title,
        url: recipe.url,
        rating: recipe.rating,
        error: message
      });
      return { status: "failed", reason: message, title: recipe.title };
    }
  });

  const stats = results.reduce(
    (acc, result) => {
      acc[result.status] = (acc[result.status] ?? 0) + 1;
      return acc;
    },
    { imported: 0, updated: 0, skipped: 0, failed: 0, dry_run: 0 }
  );

  const artifactDir = path.join(PROJECT_ROOT, "artifacts", "recipe-imports");
  mkdirSync(artifactDir, { recursive: true });
  const artifactPath = path.join(artifactDir, `${nowStamp()}-punchfork-import.json`);
  writeFileSync(
    artifactPath,
    JSON.stringify(
      {
        runConfig,
        stats,
        recipes: artifactRows
      },
      null,
      2
    )
  );

  log(`Artifact written to ${artifactPath}`);

  if (!DRY_RUN) {
    await finalizeImportRun(runId, stats.failed > 0 ? "failed" : "completed", stats);
  }

  if (!DRY_RUN && DRAIN_EMBEDDINGS) {
    const drainSummary = await drainEmbeddingQueue({
      callInternalFunction,
      log,
      maxRuns: EMBEDDING_DRAIN_MAX_RUNS,
      maxJobsPerRun: EMBEDDING_DRAIN_MAX_JOBS,
      sleepMs: EMBEDDING_DRAIN_SLEEP_MS
    });

    log(
      `Embedding drain summary: runs=${drainSummary.runCount}, processed=${drainSummary.totalProcessed}, failed=${drainSummary.totalFailed}, rate_limited=${Boolean(drainSummary.lastResult?.rateLimited)}`
    );
  }

  log(`Done. Stats: ${JSON.stringify(stats)}`);
}

await main();
