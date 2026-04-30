import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { drainEmbeddingQueue } from "./_shared/embedding-queue.mjs";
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
  pint: { display: "pint", baseUnit: "ml", multiplier: 473.176, kind: "volume" },
  pints: { display: "pint", baseUnit: "ml", multiplier: 473.176, kind: "volume" },
  quart: { display: "quart", baseUnit: "ml", multiplier: 946.353, kind: "volume" },
  quarts: { display: "quart", baseUnit: "ml", multiplier: 946.353, kind: "volume" },
  clove: { display: "clove", baseUnit: "piece", multiplier: 1, kind: "count" },
  cloves: { display: "clove", baseUnit: "piece", multiplier: 1, kind: "count" },
  can: { display: "can", baseUnit: "piece", multiplier: 1, kind: "count" },
  cans: { display: "can", baseUnit: "piece", multiplier: 1, kind: "count" },
  tin: { display: "tin", baseUnit: "piece", multiplier: 1, kind: "count" },
  tins: { display: "tin", baseUnit: "piece", multiplier: 1, kind: "count" },
  bunch: { display: "bunch", baseUnit: "piece", multiplier: 1, kind: "count" },
  bunches: { display: "bunch", baseUnit: "piece", multiplier: 1, kind: "count" },
  sprig: { display: "sprig", baseUnit: "piece", multiplier: 1, kind: "count" },
  sprigs: { display: "sprig", baseUnit: "piece", multiplier: 1, kind: "count" },
  slice: { display: "slice", baseUnit: "piece", multiplier: 1, kind: "count" },
  slices: { display: "slice", baseUnit: "piece", multiplier: 1, kind: "count" },
  fillet: { display: "fillet", baseUnit: "piece", multiplier: 1, kind: "count" },
  fillets: { display: "fillet", baseUnit: "piece", multiplier: 1, kind: "count" },
  breast: { display: "breast", baseUnit: "piece", multiplier: 1, kind: "count" },
  breasts: { display: "breast", baseUnit: "piece", multiplier: 1, kind: "count" },
  whole: { display: "whole", baseUnit: "piece", multiplier: 1, kind: "count" },
  stalk: { display: "stalk", baseUnit: "piece", multiplier: 1, kind: "count" },
  stalks: { display: "stalk", baseUnit: "piece", multiplier: 1, kind: "count" },
  head: { display: "head", baseUnit: "piece", multiplier: 1, kind: "count" },
  heads: { display: "head", baseUnit: "piece", multiplier: 1, kind: "count" }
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
const THEMEALDB_API_KEY = String(FLAGS["themealdb-key"] ?? FLAGS.key ?? resolveEnv("THEMEALDB_API_KEY") ?? "1").trim();
const MAX_RECIPES = FLAGS.limit ? Number(FLAGS.limit) : null;
const CATEGORY_FILTER = FLAGS.category ? String(FLAGS.category).trim() : null;
const AREA_FILTER = FLAGS.area ? String(FLAGS.area).trim() : null;
const INGREDIENT_FILTER = FLAGS.ingredient ? String(FLAGS.ingredient).trim() : null;
const INCLUDE_DESSERTS = Boolean(FLAGS["include-desserts"]);
const INCLUDE_BREAKFAST = Boolean(FLAGS["include-breakfast"]);
const DRY_RUN = Boolean(FLAGS["dry-run"]);
const SKIP_AI = Boolean(FLAGS["skip-ai"]);
const SKIP_EMBEDDINGS = Boolean(FLAGS["skip-embeddings"]);
const REPAIR_PARTIALS_ONLY = Boolean(FLAGS["repair-partials-only"]);
const DRAIN_EMBEDDINGS = !SKIP_EMBEDDINGS && !Boolean(FLAGS["no-drain-embeddings"]);
const EMBEDDING_DRAIN_MAX_RUNS = Math.max(1, Number(FLAGS["embedding-drain-max-runs"] ?? 120));
const EMBEDDING_DRAIN_MAX_JOBS = Math.max(1, Number(FLAGS["embedding-drain-max-jobs"] ?? 12));
const EMBEDDING_DRAIN_SLEEP_MS = Math.max(0, Number(FLAGS["embedding-drain-sleep-ms"] ?? 400));
let importAuditAvailable = true;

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

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanLines(value) {
  return String(value ?? "")
    .split(/\r?\n+/)
    .map((line) => cleanText(line))
    .filter(Boolean);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function resolveMealSourceUrl(meal) {
  const source = cleanText(meal.strSource);
  if (source.startsWith("http://") || source.startsWith("https://")) {
    return source;
  }

  return `https://www.themealdb.com/meal/${meal.idMeal}-${slugify(meal.strMeal)}-recipe`;
}

function resolveSourceName(sourceUrl) {
  try {
    const hostname = new URL(sourceUrl).hostname.replace(/^www\./, "");
    return hostname.toLowerCase() === "themealdb.com" ? "TheMealDB" : hostname;
  } catch {
    return "TheMealDB";
  }
}

function resolveSourceDomain(sourceUrl) {
  try {
    return new URL(sourceUrl).hostname.replace(/^www\./, "");
  } catch {
    return "themealdb.com";
  }
}

function shouldSkipMeal(meal) {
  const category = cleanText(meal.strCategory).toLowerCase();
  if (!INCLUDE_DESSERTS && category === "dessert") {
    return "Dessert excluded by default";
  }

  if (!INCLUDE_BREAKFAST && category === "breakfast") {
    return "Breakfast excluded by default";
  }

  return null;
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
    if (!denominator) {
      return Number(whole);
    }
    return Number(whole) + numerator / denominator;
  }

  if (/^\d+\/\d+$/.test(text)) {
    const [numerator, denominator] = text.split("/").map(Number);
    if (!denominator) {
      return null;
    }
    return numerator / denominator;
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
  if (word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.endsWith("oes")) {
    return word.slice(0, -2);
  }
  if (word.endsWith("s") && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }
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
  if (/(chicken|beef|pork|lamb|goat|turkey|bacon|sausage|ham)/.test(lowered)) {
    return "protein";
  }
  if (/(salmon|prawn|shrimp|fish|tuna|cod|mackerel|seafood)/.test(lowered)) {
    return "seafood";
  }
  if (/(onion|garlic|shallot|scallion)/.test(lowered)) {
    return "allium";
  }
  if (/(rice|pasta|noodle|bread|flour|tortilla|potato)/.test(lowered)) {
    return "carb";
  }
  if (/(bean|lentil|chickpea|pea)/.test(lowered)) {
    return "legume";
  }
  if (/(milk|cream|cheese|butter|yogurt)/.test(lowered)) {
    return "dairy";
  }
  if (/(cilantro|parsley|basil|mint|dill|oregano|thyme|rosemary)/.test(lowered)) {
    return "herb";
  }
  if (/(broth|stock|water|vinegar|soy sauce|hot sauce|oil|juice)/.test(lowered)) {
    return "liquid";
  }
  return null;
}

function inferMealRole(title, category, dishTypeTags) {
  const lowered = `${title} ${category} ${dishTypeTags.join(" ")}`.toLowerCase();
  if (/(salad|sandwich|wrap|soup)/.test(lowered)) {
    return "lunch";
  }
  if (/(curry|roast|stew|chili|casserole|lasagna|pie|pasta|skillet|bake)/.test(lowered)) {
    return "dinner";
  }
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
  if (/(pie)/.test(lowered) && !/(dessert)/.test(lowered)) tags.add("pie");
  if (tags.size === 0) tags.add("main-course");

  return [...tags].slice(0, 4);
}

function inferBatchFriendly(title, category, instructions) {
  const lowered = `${title} ${category} ${instructions}`.toLowerCase();
  return /(stew|chili|curry|casserole|lasagna|bake|soup|pie|rice|noodle|pasta)/.test(lowered);
}

function inferGoalTags({ title, category, instructions, ingredientNames, batchFriendly }) {
  const lowered = `${title} ${category} ${instructions}`.toLowerCase();
  const tags = new Set();

  if (batchFriendly) {
    tags.add("meal-prep");
  }

  if (/(chicken|beef|pork|lamb|goat|turkey|egg|salmon|tuna|fish|shrimp|prawn)/.test(lowered)) {
    tags.add("high-protein");
  }

  if (tags.has("high-protein") && ingredientNames.some((name) => /(rice|pasta|noodle|potato|bread|tortilla)/.test(name))) {
    tags.add("muscle-gain");
  }

  if (ingredientNames.length <= 8 && !/(slow|simmer for 1 hour|bake for 45|marinate overnight)/.test(lowered)) {
    tags.add("quick");
  }

  if (!/(salmon|prawn|shrimp|lamb|steak)/.test(lowered) && ingredientNames.length <= 10) {
    tags.add("budget");
  }

  if (!/(ghost pepper|scotch bonnet|habanero|tripe|liver|kidney)/.test(lowered)) {
    tags.add("family-friendly");
  }

  if (ingredientNames.some((name) => /(bean|lentil|chickpea|pea|cabbage|broccoli|spinach|kale)/.test(name))) {
    tags.add("fiber-forward");
  }

  if (!ingredientNames.some((name) => /(rice|pasta|noodle|potato|bread|tortilla|flour)/.test(name))) {
    tags.add("lower-carb");
  }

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
  if (mealRole === "lunch") {
    return { lunch: 0.82, dinner: 0.46 };
  }
  if (mealRole === "dinner") {
    return { lunch: 0.46, dinner: 0.82 };
  }
  if (dishTypeTags.some((tag) => ["salad", "soup", "sandwich", "wrap"].includes(tag))) {
    return { lunch: 0.72, dinner: 0.58 };
  }
  return { lunch: 0.58, dinner: 0.74 };
}

function inferMaxRepeatUses(batchFriendly, dishTypeTags) {
  if (batchFriendly || dishTypeTags.some((tag) => ["soup", "stew", "casserole", "pasta", "bowl"].includes(tag))) {
    return 3;
  }
  return 2;
}

function fallbackSummary(instructions) {
  const firstSentence = cleanText(instructions).split(/(?<=[.!?])\s+/)[0];
  return firstSentence ? firstSentence.slice(0, 180) : null;
}

function normalizeGoalTags(tags) {
  return unique((tags ?? []).map((tag) => cleanText(tag).toLowerCase()).filter((tag) => GOAL_TAGS.has(tag)));
}

function extractIngredientPairs(meal) {
  const pairs = [];
  for (let index = 1; index <= 20; index += 1) {
    const ingredientName = cleanText(meal[`strIngredient${index}`]);
    if (!ingredientName) {
      continue;
    }

    const measureText = cleanText(meal[`strMeasure${index}`]);
    pairs.push({
      position: pairs.length + 1,
      ingredientName,
      measureText,
      rawText: cleanText(`${measureText} ${ingredientName}`),
      optional: false
    });
  }

  return pairs;
}

function buildNormalizationInput(meal, ingredientPairs, sourceUrl) {
  return [
    `Title: ${meal.strMeal}`,
    `Category: ${cleanText(meal.strCategory) || "unknown"}`,
    `Area: ${cleanText(meal.strArea) || "unknown"}`,
    `Source URL: ${sourceUrl}`,
    `Image URL: ${cleanText(meal.strMealThumb) || "unknown"}`,
    "",
    "Ingredients:",
    ...ingredientPairs.map((pair) => `- ${pair.rawText}`),
    "",
    "Instructions:",
    cleanText(meal.strInstructions)
  ].join("\n");
}

async function theMealDbFetch(endpoint, params = {}) {
  const searchParams = new URLSearchParams(params);
  const url = `https://www.themealdb.com/api/json/v1/${THEMEALDB_API_KEY}/${endpoint}?${searchParams.toString()}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`TheMealDB request failed: ${response.status} ${await response.text()}`);
  }
  return response.json();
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

async function fetchMealIndex() {
  const indexSets = [];

  if (INGREDIENT_FILTER) {
    const data = await theMealDbFetch("filter.php", { i: INGREDIENT_FILTER });
    indexSets.push(data.meals ?? []);
  }

  if (CATEGORY_FILTER) {
    const data = await theMealDbFetch("filter.php", { c: CATEGORY_FILTER });
    indexSets.push(data.meals ?? []);
  }

  if (AREA_FILTER) {
    const data = await theMealDbFetch("filter.php", { a: AREA_FILTER });
    indexSets.push(data.meals ?? []);
  }

  if (indexSets.length > 0) {
    const [firstSet, ...restSets] = indexSets;
    const allowedIds = restSets.map((rows) => new Set(rows.map((row) => String(row.idMeal))));
    return firstSet.filter((row) => allowedIds.every((ids) => ids.has(String(row.idMeal))));
  }

  const categoriesResponse = await theMealDbFetch("list.php", { c: "list" });
  const categories = (categoriesResponse.meals ?? [])
    .map((entry) => cleanText(entry.strCategory))
    .filter(Boolean)
    .filter((category) => INCLUDE_DESSERTS || category.toLowerCase() !== "dessert")
    .filter((category) => INCLUDE_BREAKFAST || category.toLowerCase() !== "breakfast");

  const indexRows = [];
  for (const category of categories) {
    log(`Fetching category index: ${category}`);
    const data = await theMealDbFetch("filter.php", { c: category });
    indexRows.push(...(data.meals ?? []));
    await sleep(100);
  }

  return indexRows;
}

async function fetchMealDetails(mealId) {
  const data = await theMealDbFetch("lookup.php", { i: mealId });
  return Array.isArray(data.meals) ? data.meals[0] ?? null : null;
}

function mergeNormalizedMeal(meal, ingredientPairs, aiPayload, sourceUrl) {
  const title = cleanText(aiPayload?.title) || cleanText(meal.strMeal);
  const sourceCategory = cleanText(meal.strCategory) || cleanText(aiPayload?.source_category) || null;
  const sourceArea = cleanText(meal.strArea) || cleanText(aiPayload?.source_area) || null;
  const dishTypeTags = unique([
    ...(aiPayload?.dish_type_tags ?? []),
    ...inferDishTypeTags(title, sourceCategory ?? "", cleanText(meal.strInstructions))
  ]);
  const batchFriendly = Boolean(aiPayload?.batch_friendly ?? inferBatchFriendly(title, sourceCategory ?? "", cleanText(meal.strInstructions)));
  const goalTags = unique([
    ...normalizeGoalTags(aiPayload?.goal_tags ?? []),
    ...inferGoalTags({
      title,
      category: sourceCategory ?? "",
      instructions: cleanText(meal.strInstructions),
      ingredientNames: ingredientPairs.map((pair) => canonicalizeIngredientName(pair.ingredientName)),
      batchFriendly
    })
  ]);
  const mealRole = aiPayload?.meal_role && ["lunch", "dinner", "either"].includes(aiPayload.meal_role)
    ? aiPayload.meal_role
    : inferMealRole(title, sourceCategory ?? "", dishTypeTags);
  const fitScores = inferFitScores(mealRole, dishTypeTags);
  const mealPrepScore = inferMealPrepScore({
    batchFriendly,
    dishTypeTags,
    ingredientCount: ingredientPairs.length
  });

  return {
    title,
    summary: cleanText(aiPayload?.summary) || fallbackSummary(meal.strInstructions),
    sourceName: resolveSourceName(sourceUrl),
    sourceUrl,
    imageUrl: cleanText(meal.strMealThumb) || null,
    sourceCategory,
    sourceArea,
    servingsDefault: typeof aiPayload?.servings_default === "number" ? aiPayload.servings_default : null,
    prepTimeMinutes: Number.isInteger(aiPayload?.prep_time_minutes) ? aiPayload.prep_time_minutes : null,
    cookTimeMinutes: Number.isInteger(aiPayload?.cook_time_minutes) ? aiPayload.cook_time_minutes : null,
    totalTimeMinutes: Number.isInteger(aiPayload?.total_time_minutes) ? aiPayload.total_time_minutes : null,
    mealRole,
    batchFriendly,
    mealPrepScore,
    lunchFitScore: fitScores.lunch,
    dinnerFitScore: fitScores.dinner,
    maxRepeatUses: inferMaxRepeatUses(batchFriendly, dishTypeTags),
    cuisineTags: unique([sourceArea?.toLowerCase() ?? null, ...(aiPayload?.cuisine_tags ?? []).map((tag) => cleanText(tag).toLowerCase())]),
    dietaryTags: unique((aiPayload?.dietary_tags ?? []).map((tag) => cleanText(tag).toLowerCase())),
    dishTypeTags,
    goalTags,
    equipmentTags: unique((aiPayload?.equipment_tags ?? []).map((tag) => cleanText(tag).toLowerCase())),
    hostedContentStatus: "hosted_snapshot",
    qualityScore: inferQualityScore({ ingredientPairs, instructions: meal.strInstructions, imageUrl: meal.strMealThumb }),
    qualityScoreSource: "themealdb_heuristic",
    content: buildRecipeContent(meal, ingredientPairs, aiPayload)
  };
}

function inferQualityScore({ ingredientPairs, instructions, imageUrl }) {
  let score = 58;
  if (ingredientPairs.length >= 5) score += 8;
  if (ingredientPairs.length >= 8) score += 5;
  if (cleanText(instructions).length >= 500) score += 12;
  if (cleanText(instructions).length >= 1000) score += 5;
  if (cleanText(imageUrl)) score += 6;
  return Number(clamp(score, 45, 86).toFixed(4));
}

function buildRecipeContent(meal, ingredientPairs, aiPayload) {
  const instructionSteps = cleanLines(meal.strInstructions)
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z0-9])/))
    .map((line) => cleanText(line))
    .filter((line) => line.length >= 8);

  const sourceArea = cleanText(meal.strArea);
  const sourceCategory = cleanText(meal.strCategory);

  return {
    contentSource: "themealdb_api",
    authorName: "TheMealDB",
    attributionText: sourceArea && sourceCategory ? `${sourceArea} ${sourceCategory} recipe from TheMealDB` : "Recipe data from TheMealDB",
    yieldText: typeof aiPayload?.servings_default === "number" ? `${aiPayload.servings_default} servings` : null,
    timeText: typeof aiPayload?.total_time_minutes === "number" ? `${aiPayload.total_time_minutes} minutes` : null,
    heroDescription: cleanText(aiPayload?.summary) || fallbackSummary(meal.strInstructions),
    ingredientGroups: [
      {
        name: "Ingredients",
        items: ingredientPairs.map((pair) => pair.rawText)
      }
    ],
    instructions: instructionSteps,
    equipment: unique((aiPayload?.equipment_tags ?? []).map((tag) => cleanText(tag).toLowerCase())),
    storageNotes: null,
    rawSchema: {
      source: "themealdb",
      meal_id: String(meal.idMeal),
      category: sourceCategory || null,
      area: sourceArea || null,
      tags: cleanText(meal.strTags) ? cleanText(meal.strTags).split(",").map((tag) => cleanText(tag)).filter(Boolean) : []
    }
  };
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
    source_domain: resolveSourceDomain(sourceUrl),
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

async function upsertRecipeRow(sourceId, normalizedMeal, existingRecipeId) {
  const payload = {
    source_id: sourceId,
    title: normalizedMeal.title,
    summary: normalizedMeal.summary,
    image_url: normalizedMeal.imageUrl,
    source_url: normalizedMeal.sourceUrl,
    source_name: normalizedMeal.sourceName,
    source_category: normalizedMeal.sourceCategory,
    source_area: normalizedMeal.sourceArea,
    servings_default: normalizedMeal.servingsDefault,
    prep_time_minutes: normalizedMeal.prepTimeMinutes,
    cook_time_minutes: normalizedMeal.cookTimeMinutes,
    total_time_minutes: normalizedMeal.totalTimeMinutes,
    meal_role: normalizedMeal.mealRole,
    batch_friendly: normalizedMeal.batchFriendly,
    meal_prep_score: normalizedMeal.mealPrepScore,
    lunch_fit_score: normalizedMeal.lunchFitScore,
    dinner_fit_score: normalizedMeal.dinnerFitScore,
    max_repeat_uses: normalizedMeal.maxRepeatUses,
    cuisine_tags: normalizedMeal.cuisineTags,
    dietary_tags: normalizedMeal.dietaryTags,
    dish_type_tags: normalizedMeal.dishTypeTags,
    goal_tags: normalizedMeal.goalTags,
    equipment_tags: normalizedMeal.equipmentTags,
    quality_score: normalizedMeal.qualityScore,
    quality_score_source: normalizedMeal.qualityScoreSource,
    hosted_content_status: normalizedMeal.hostedContentStatus,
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

async function upsertRecipeContent(recipeId, normalizedMeal) {
  const payload = {
    recipe_id: recipeId,
    content_status: normalizedMeal.hostedContentStatus,
    content_source: normalizedMeal.content.contentSource,
    author_name: normalizedMeal.content.authorName,
    attribution_text: normalizedMeal.content.attributionText,
    yield_text: normalizedMeal.content.yieldText,
    time_text: normalizedMeal.content.timeText,
    hero_description: normalizedMeal.content.heroDescription,
    ingredient_groups: normalizedMeal.content.ingredientGroups,
    instruction_steps: normalizedMeal.content.instructions,
    equipment_items: normalizedMeal.content.equipment,
    storage_notes: normalizedMeal.content.storageNotes,
    raw_schema: normalizedMeal.content.rawSchema,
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
    const normalizedIngredientId = await ensureNormalizedIngredient(
      ingredientCache,
      pair.ingredientName,
      measure.packageUnitKind
    );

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

async function fetchExistingRecipe(sourceUrl) {
  const { data, error } = await supabase
    .schema("catalog")
    .from("recipes")
    .select(`
      id,
      recipe_ingredients(id),
      recipe_contents(recipe_id)
    `)
    .eq("source_url", sourceUrl)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return null;
  }

  const ingredientCount = Array.isArray(data.recipe_ingredients) ? data.recipe_ingredients.length : 0;
  const hasContent = Array.isArray(data.recipe_contents) ? data.recipe_contents.length > 0 : Boolean(data.recipe_contents);

  return {
    id: data.id,
    isComplete: ingredientCount > 0 && hasContent
  };
}

async function createImportRun(configJson) {
  if (DRY_RUN || !importAuditAvailable) {
    return null;
  }

  const { data, error } = await supabase
    .schema("ops")
    .from("recipe_import_runs")
    .insert({
      source_name: "TheMealDB",
      source_key: "themealdb",
      status: "running",
      initiated_by: "manual_cli",
      config_json: configJson
    })
    .select("id")
    .single();

  if (error?.message === "Invalid schema: ops") {
    importAuditAvailable = false;
    log("Import audit disabled because the ops schema is not exposed through Supabase PostgREST");
    return null;
  }

  if (error || !data) {
    throw new Error(error?.message ?? "Unable to create import run");
  }

  return data.id;
}

async function logImportItem(runId, payload) {
  if (!runId || DRY_RUN || !importAuditAvailable) {
    return;
  }

  await supabase
    .schema("ops")
    .from("recipe_import_run_items")
    .upsert(payload, { onConflict: "run_id,external_recipe_id" });
}

async function finalizeImportRun(runId, status, statsJson, notes = null) {
  if (!runId || DRY_RUN || !importAuditAvailable) {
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

async function processMeal(meal, runId, ingredientCache) {
  const skipReason = shouldSkipMeal(meal);
  if (skipReason) {
    await logImportItem(runId, {
      run_id: runId,
      external_recipe_id: String(meal.idMeal),
      source_url: resolveMealSourceUrl(meal),
      recipe_title: meal.strMeal,
      status: "skipped",
      notes: skipReason,
      payload_json: meal
    });
    return { status: "skipped", reason: skipReason, title: meal.strMeal };
  }

  const ingredientPairs = extractIngredientPairs(meal);
  if (ingredientPairs.length < 3) {
    const reason = "Recipe has fewer than 3 ingredients";
    await logImportItem(runId, {
      run_id: runId,
      external_recipe_id: String(meal.idMeal),
      source_url: resolveMealSourceUrl(meal),
      recipe_title: meal.strMeal,
      status: "skipped",
      notes: reason,
      payload_json: meal
    });
    return { status: "skipped", reason, title: meal.strMeal };
  }

  const sourceUrl = resolveMealSourceUrl(meal);
  
  const existingRecipe = await fetchExistingRecipe(sourceUrl);
  if (existingRecipe?.isComplete) {
    const reason = "Recipe already exists";
    await logImportItem(runId, {
      run_id: runId,
      external_recipe_id: String(meal.idMeal),
      source_url: sourceUrl,
      recipe_title: meal.strMeal,
      status: "skipped",
      notes: reason,
      payload_json: meal
    });
    return { status: "skipped", reason, title: meal.strMeal };
  }

  if (!existingRecipe && REPAIR_PARTIALS_ONLY) {
    const reason = "No partial existing recipe to repair";
    return { status: "skipped", reason, title: meal.strMeal };
  }

  const sourceName = resolveSourceName(sourceUrl);
  const normalizationInput = buildNormalizationInput(meal, ingredientPairs, sourceUrl);
  let aiPayload = null;

  if (!SKIP_AI) {
    try {
      aiPayload = await callInternalFunction("recipe-source-normalize", {
        sourceHtml: normalizationInput,
        sourceUrl,
        sourceName
      });
    } catch (error) {
      log(`AI normalization fallback for ${meal.strMeal}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const normalizedMeal = mergeNormalizedMeal(meal, ingredientPairs, aiPayload, sourceUrl);
  if (DRY_RUN) {
    return {
      status: "dry_run",
      sourceUrl,
      normalizedMeal,
      ingredientPairs
    };
  }

  const sourceId = await upsertRecipeSource(sourceUrl, normalizedMeal.sourceName);
  const recipeResult = await upsertRecipeRow(sourceId, normalizedMeal, existingRecipe?.id ?? null);
  await upsertRecipeContent(recipeResult.id, normalizedMeal);
  await replaceRecipeIngredients(recipeResult.id, ingredientPairs, ingredientCache);

  await logImportItem(runId, {
    run_id: runId,
    external_recipe_id: String(meal.idMeal),
    source_url: sourceUrl,
    recipe_title: normalizedMeal.title,
    status: recipeResult.status,
    recipe_id: recipeResult.id,
    payload_json: {
      themealdb: meal,
      normalized: normalizedMeal
    }
  });

  return {
    status: recipeResult.status,
    recipeId: recipeResult.id,
    title: normalizedMeal.title,
    sourceUrl
  };
}

async function main() {
  const runConfig = {
    source: "themealdb",
    themealdb_api_key_suffix: THEMEALDB_API_KEY === "1" ? "1" : `***${THEMEALDB_API_KEY.slice(-4)}`,
    category: CATEGORY_FILTER,
    area: AREA_FILTER,
    ingredient: INGREDIENT_FILTER,
    limit: MAX_RECIPES,
    include_desserts: INCLUDE_DESSERTS,
    include_breakfast: INCLUDE_BREAKFAST,
    skip_ai: SKIP_AI,
    skip_embeddings: SKIP_EMBEDDINGS,
    drain_embeddings: DRAIN_EMBEDDINGS,
    repair_partials_only: REPAIR_PARTIALS_ONLY,
    dry_run: DRY_RUN
  };

  log(`Starting TheMealDB import with config ${JSON.stringify(runConfig)}`);
  const runId = await createImportRun(runConfig);
  const ingredientCache = DRY_RUN ? null : await loadNormalizedIngredientCache();

  try {
    const indexRows = await fetchMealIndex();
    const dedupedMealIds = unique(indexRows.map((row) => String(row.idMeal)));
    log(`Collected ${dedupedMealIds.length} candidate meal ids`);

    const results = [];
    const meals = [];
    let successfulWrites = 0;

    for (const mealId of dedupedMealIds) {
      if (MAX_RECIPES !== null && successfulWrites >= MAX_RECIPES) {
        break;
      }
      
      const meal = await fetchMealDetails(mealId);
      await sleep(80);
      if (!meal) continue;
      
      meals.push(meal);
      try {
        const result = await processMeal(meal, runId, ingredientCache);
        results.push(result);
        log(`${result.status.toUpperCase()} ${result.title ?? meal.strMeal}`);
        
        if (result.status === "imported" || result.status === "updated") {
          successfulWrites++;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        results.push({ status: "failed", title: meal.strMeal, error: message });
        await logImportItem(runId, {
          run_id: runId,
          external_recipe_id: String(meal.idMeal),
          source_url: resolveMealSourceUrl(meal),
          recipe_title: meal.strMeal,
          status: "failed",
          notes: message,
          payload_json: meal
        });
        log(`FAILED ${meal.strMeal}: ${message}`);
      }
    }

    const stats = {
      total_candidates: dedupedMealIds.length,
      fetched_meals: meals.length,
      imported: results.filter((item) => item.status === "imported").length,
      updated: results.filter((item) => item.status === "updated").length,
      skipped: results.filter((item) => item.status === "skipped").length,
      failed: results.filter((item) => item.status === "failed").length,
      dry_run: results.filter((item) => item.status === "dry_run").length
    };

    const artifactDir = path.join(PROJECT_ROOT, "artifacts", "recipe-imports");
    mkdirSync(artifactDir, { recursive: true });
    const artifactPath = path.join(artifactDir, `${nowStamp()}-themealdb-import.json`);
    writeFileSync(
      artifactPath,
      JSON.stringify(
        {
          runId,
          runConfig,
          stats,
          meals,
          results
        },
        null,
        2
      )
    );

    await finalizeImportRun(runId, stats.failed > 0 ? "completed_with_errors" : "completed", stats, artifactPath);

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

    log(`Import finished. Imported ${stats.imported}, updated ${stats.updated}, skipped ${stats.skipped}, failed ${stats.failed}.`);
    log(`Artifact written to ${artifactPath}`);
    if (!DRY_RUN) {
      log(`Run id: ${runId}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finalizeImportRun(runId, "failed", { error: message }, message);
    throw error;
  }
}

await main();
