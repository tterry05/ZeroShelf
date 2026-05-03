const USDA_API_BASE = "https://api.nal.usda.gov/fdc/v1";

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function titleCase(value) {
  return cleanText(value)
    .toLowerCase()
    .replace(/\b([a-z])/g, (match) => match.toUpperCase());
}

function canonicalizeQuery(value) {
  return cleanText(value)
    .toLowerCase()
    .replace(/\b(?:cavolo nero)\b/g, "kale")
    .replace(/\b(?:courgette)\b/g, "zucchini")
    .replace(/\b(?:aubergine)\b/g, "eggplant")
    .replace(/\b(?:coriander)\b/g, "cilantro")
    .replace(/\b(?:chilli)\b/g, "chili")
    .replace(/\bwhite miso soup white miso\b/g, "white miso")
    .replace(/\bcedar s all natural hommus chipotle chipotle\b/g, "chipotle hummus")
    .replace(/\bflatbreads warmed\b/g, "flatbreads")
    .replace(/\b(?:chestnut mushrooms?)\b/g, "mushrooms")
    .replace(/\b(?:flaked almonds?)\b/g, "almonds")
    .replace(/\b(?:ball mozzarella)\b/g, "mozzarella")
    .replace(/\b(?:garlic cloves?)\b/g, "garlic")
    .replace(/\b(?:mixed herbs?)\b/g, "herbs")
    .replace(/\b(?:tomato pur\s+e)\b/g, "tomato puree")
    .replace(/\busing a mandoline\b/g, " ")
    .replace(/\bthinly\b/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^\w\s/-]+/g, " ")
    .replace(/\b(?:about|and|around|approx(?:imately)?|optional|fresh|finely|roughly|chopped|minced|mince|diced|sliced|large|small|medium|extra|finely|ground|flaked|crushed|whole|peeled|shelled|trimmed|mixed|garnish|garnished|serve|serving|ball|balls|clove|cloves|for|to)\b/g, " ")
    .replace(/^\s*(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(?:x\s*)?/i, " ")
    .replace(
      /^\s*(?:cup|cups|tbsp|tablespoon|tablespoons|tsp|teaspoon|teaspoons|oz|ounce|ounces|lb|pound|pounds|g|kg|gram|grams|ml|l|pinch|dash|clove|cloves|slice|slices|can|cans|package|packages|jar|jars|bag|bags|bottle|bottles|box|boxes|tub|tubs|bunch|bunches|head|heads)\b/i,
      " "
    )
    .replace(/\b(?:of|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUsdaName(value) {
  return titleCase(cleanText(value).replace(/\s+/g, " "));
}

function lower(value) {
  return cleanText(value).toLowerCase();
}

function foodCategoryText(food) {
  const category = food?.foodCategory;
  if (!category) {
    return "";
  }

  if (typeof category === "string") {
    return lower(category);
  }

  return lower([category?.description, category?.name].filter(Boolean).join(" "));
}

function foodText(food) {
  return lower([foodCategoryText(food), food?.description, food?.brandOwner, food?.ingredients].filter(Boolean).join(" "));
}

function matchesAny(text, patterns) {
  return patterns.some((pattern) => pattern.test(text));
}

function inferQueryFamily(query) {
  const text = foodText({ description: query });

  if (matchesAny(text, [/(fish|salmon|tuna|shrimp|crab|lobster|cod|tilapia|anchovy|sardine|seafood)/])) {
    return "seafood";
  }
  if (matchesAny(text, [/(flatbread|flatbreads)/])) {
    return "grain";
  }
  if (matchesAny(text, [/(chicken|turkey|beef|pork|veal|lamb|bacon|ham|sausage|steak|meat|protein|tofu|tempeh|egg|eggs|caribou|emu)/])) {
    return "protein";
  }
  if (matchesAny(text, [/(oil|vinegar|broth|stock|sauce|condiment|mustard|ketchup|mayo|soy sauce|hot sauce|salsa|honey|jam|jelly|preserve|marmalade|syrup|extract|paste|wine|beer|liquor|alcohol|beverage|drink|soup|dressing|tahini|peanut butter|almond butter|cashew butter|sunflower butter|nut butter|nut paste|nuts?|seeds?|agave|chocolate candy)/])) {
    return "pantry";
  }
  if (matchesAny(text, [/(milk|cheese|yogurt|cream|butter|sour cream|buttermilk|curd|whey|mozzarella|halloumi|ricotta|mascarpone|custard)/])) {
    return "dairy";
  }
  if (matchesAny(text, [/(bread|flatbread|flatbreads|tortilla|rice|pasta|noodle|flour|oat|cereal|grain|barley|quinoa|couscous|bagel|pretzel|crouton|cracker|chip|muffin|granola|macaroni|cornflour|breadcrumbs?)/])) {
    return "grain";
  }
  if (matchesAny(text, [/\b(?:bean|lentils?|chickpeas?|peas?|legumes?|edamame|soy(?:beans?)?|tofu|tempeh)\b/])) {
    return "legume";
  }
  if (matchesAny(text, [/(herb|basil|cilantro|parsley|dill|mint|oregano|thyme|rosemary|sage|seasoning|spice|salt|pepper|paprika|cumin|curry|turmeric|cinnamon|cardamom|clove|nutmeg|vanilla|chilli|chili|bay leaf)/])) {
    return "spice";
  }
  if (matchesAny(text, [/(tomato|pepper|onion|garlic|carrot|broccoli|cauliflower|spinach|lettuce|cabbage|kale|zucchini|squash|celery|potato|sweet potato|corn|cucumber|mushroom|vegetable|produce|lemon|lime|orange|apple|mango|peach|plum|pineapple|avocado|guava|beetroot|beet)/])) {
    return "produce";
  }

  return null;
}

function deriveIngredientFamily(food) {
  const text = foodText(food);
  const category = foodCategoryText(food);

  if (matchesAny(category, [/finfish/, /shellfish/, /seafood/]) || matchesAny(text, [/(fish|salmon|tuna|shrimp|crab|lobster|cod|tilapia|anchovy|sardine|seafood|fish)/])) {
    return "seafood";
  }
  if (matchesAny(text, [/(flatbread|flatbreads)/])) {
    return "grain";
  }
  if (matchesAny(category, [/(beef|pork|poultry|meat|game|egg)/]) || matchesAny(text, [/(chicken|turkey|beef|pork|veal|lamb|bacon|ham|sausage|steak|meat|protein|tofu|tempeh|caribou|emu|egg)/])) {
    return "protein";
  }
  if (matchesAny(category, [/(fats and oils|soups|sauces|gravies|beverages|sweets|nut and seed products|confectionery)/]) || matchesAny(text, [/(oil|vinegar|broth|stock|sauce|condiment|mustard|ketchup|mayo|soy sauce|hot sauce|salsa|honey|jam|jelly|preserve|marmalade|syrup|extract|paste|wine|beer|liquor|alcohol|beverage|drink|soup|dressing|tahini|peanut butter|almond butter|cashew butter|sunflower butter|nut butter|nut paste|nuts?|seeds?|agave|chocolate candy)/])) {
    return "pantry";
  }
  if (matchesAny(category, [/(dairy|milk|egg products)/]) || matchesAny(text, [/(milk|cheese|yogurt|cream|butter|sour cream|buttermilk|curd|whey|custard)/])) {
    return "dairy";
  }
  if (matchesAny(category, [/(cereal grains|baked products|breakfast cereals|pasta|snacks)/]) || matchesAny(text, [/(bread|flatbread|flatbreads|tortilla|rice|pasta|noodle|flour|oat|cereal|grain|barley|quinoa|couscous|bagel|pretzel|crouton|cracker|chip|muffin|granola|macaroni|cornflour)/])) {
    return "grain";
  }
  if (matchesAny(category, [/(legume|bean)/]) || matchesAny(text, [/\b(?:bean|lentils?|chickpeas?|peas?|legumes?|edamame|soy(?:beans?)?|tofu|tempeh)\b/])) {
    return "legume";
  }
  if (matchesAny(category, [/(spices|herbs)/]) || matchesAny(text, [/(herb|basil|cilantro|parsley|dill|mint|oregano|thyme|rosemary|sage|seasoning|spice|salt|pepper|paprika|cumin|curry|turmeric|cinnamon|cardamom|clove|nutmeg|vanilla|chilli|chili|bay leaf)/])) {
    return "spice";
  }
  if (matchesAny(category, [/(fruit|vegetable|herb|produce)/]) || matchesAny(text, [/(tomato|pepper|onion|garlic|carrot|broccoli|cauliflower|spinach|lettuce|cabbage|kale|zucchini|squash|celery|potato|sweet potato|corn|cucumber|mushroom|vegetable|produce|lemon|lime|orange|apple|mango|peach|plum|pineapple|avocado|guava|beetroot|beet|shoots)/])) {
    return "produce";
  }
  if (food?.dataType === "Branded") {
    return "pantry";
  }

  return null;
}

function derivePackageUnitKind(food) {
  const text = foodText(food);
  const category = foodCategoryText(food);

  if (matchesAny(text, [/(flatbread|flatbreads|bread|tortilla|naan|pita|bun|roll|bagel|crouton|cracker|pretzel|muffin|macaroni|pasta|noodle)/])) {
    return "weight";
  }
  if (matchesAny(category, [/(beverages|soups|sauces|gravies|fats and oils|dairy and egg products|sweets)/]) || matchesAny(text, [/(broth|stock|milk|juice|sauce|soup|water|cream|yogurt|liquid|bottle|carton|can|jar|wine|beer|extract|syrup|honey|dressing|mayo|mustard|ketchup|vinaigrette|condiment)/])) {
    return "volume";
  }
  if (matchesAny(text, [/(count|bunch|clove|head|slice|piece|stick|bag|box|package|pack|tube|tub|jar|can|bottle|dozen|egg|leaf|sprig|bagel|pretzel|muffin|bar|roll|cracker|crouton)/])) {
    return "count";
  }
  if (matchesAny(category, [/(baked products|cereal grains|legumes|fruits|vegetables|spices|nuts and seed products|meats|finfish|shellfish|snacks|breakfast cereals)/]) || matchesAny(text, [/(oz|ounce|ounces|g|gram|grams|kg|kilogram|pound|pounds|lb|lbs|flour|grain|rice|pasta|noodle|bread|tortilla|chip|cracker|pretzel|crouton|cake|muffin|potato|carrot|tomato|pepper|onion|garlic|chive|herb|spice|fruit|vegetable|meat|fish|tofu|tempeh|sugar|salt|oil|vinegar|sauce|condiment|syrup|honey|jam|jelly|preserve|marmalade|paste|tahini|nut|seed|emu)/])) {
    return "weight";
  }
  return null;
}

function scoreFoodResult(query, food) {
  const queryText = lower(query);
  const description = lower(food?.description);
  const category = foodCategoryText(food);
  const dataType = lower(food?.dataType);
  const queryFamily = inferQueryFamily(queryText);
  const foodFamily = deriveIngredientFamily(food);
  const tokens = unique(queryText.split(/[\s/-]+/).filter((token) => token.length > 1));
  const hits = tokens.filter((token) => description.includes(token) || category.includes(token)).length;

  let score = 0;

  if (description === queryText) score += 80;
  if (description.startsWith(queryText)) score += 35;
  if (description.includes(queryText)) score += 25;
  score += hits * 10;

  if (dataType.includes("sr legacy")) score += 12;
  if (dataType.includes("foundation")) score += 10;
  if (dataType.includes("survey")) score += 8;
  if (dataType.includes("branded")) score -= 8;

  if (/(chicken|beef|pork|turkey|fish|shrimp|tofu)/.test(queryText) && /(chicken|beef|pork|turkey|fish|shrimp|tofu)/.test(description)) {
    score += 10;
  }

  if (queryFamily && foodFamily === queryFamily) score += 35;
  if (queryFamily && foodFamily && foodFamily !== queryFamily) score -= 45;

  if (hits === 0) score -= 40;

  return { score, hits };
}

function pickBestFoodResult(query, foods) {
  const candidates = Array.isArray(foods) ? foods : [];
  if (candidates.length === 0) return null;

  const ranked = candidates
    .map((food, index) => {
      const { score, hits } = scoreFoodResult(query, food);
      return { food, index, score, hits };
    })
    .sort((left, right) => right.score - left.score || right.hits - left.hits || left.index - right.index);

  const best = ranked[0];
  if (!best || best.hits === 0 || best.score < 0) {
    return null;
  }

  return best.food ?? null;
}

async function fetchFoodDataCentral(path, apiKey, body) {
  const url = `${USDA_API_BASE}${path}${path.includes("?") ? "&" : "?"}api_key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });

  if (!response.ok) {
    throw new Error(`FDC ${path} failed: ${response.status} ${await response.text()}`);
  }

  return response.json();
}

function extractPackageSize(food) {
  const servingSize = typeof food?.servingSize === "number" ? food.servingSize : null;
  const servingUnit = cleanText(food?.servingSizeUnit || "");
  if (servingSize && servingUnit) {
    return {
      packageQuantityBase: servingSize,
      packageBaseUnit: servingUnit
    };
  }

  const portions = Array.isArray(food?.foodPortions) ? food.foodPortions : [];
  const portion = portions.find((entry) => typeof entry?.gramWeight === "number" && entry.gramWeight > 0);
  if (portion) {
    return {
      packageQuantityBase: portion.gramWeight,
      packageBaseUnit: "g"
    };
  }

  return null;
}

export {
  canonicalizeQuery,
  cleanText,
  deriveIngredientFamily,
  derivePackageUnitKind,
  extractPackageSize,
  fetchFoodDataCentral,
  lower,
  normalizeUsdaName,
  pickBestFoodResult,
  scoreFoodResult,
  titleCase,
  unique
};
