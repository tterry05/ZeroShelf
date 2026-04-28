const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (compatible; ZeroShelfImportBot/1.0; +https://zeroshelf.app/imports)";

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function asArray(value) {
  return Array.isArray(value) ? value : value == null ? [] : [value];
}

function firstString(...values) {
  for (const value of values) {
    if (typeof value === "string" && cleanText(value)) {
      return cleanText(value);
    }
  }
  return null;
}

function resolveImageUrl(image) {
  for (const candidate of asArray(image)) {
    if (typeof candidate === "string" && cleanText(candidate)) {
      return cleanText(candidate);
    }
    if (candidate && typeof candidate === "object") {
      const url = firstString(candidate.url, candidate.contentUrl);
      if (url) {
        return url;
      }
    }
  }
  return null;
}

function extractMetaTag(html, key, attr = "name") {
  const pattern = new RegExp(
    `<meta[^>]+${attr}=["']${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][^>]+content=["']([^"']+)["'][^>]*>`,
    "i"
  );
  const match = html.match(pattern);
  return match ? cleanText(match[1]) : null;
}

function parseJsonLdBlocks(html) {
  const blocks = [];
  const pattern = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  for (const match of html.matchAll(pattern)) {
    const raw = cleanText(match[1])
      .replace(/^<!--/, "")
      .replace(/-->$/, "");
    if (!raw) {
      continue;
    }

    try {
      blocks.push(JSON.parse(raw));
      continue;
    } catch {
      try {
        blocks.push(JSON.parse(raw.replace(/[\u2028\u2029]/g, "")));
      } catch {
        // Ignore malformed JSON-LD blocks.
      }
    }
  }

  return blocks;
}

function hasRecipeType(typeValue) {
  return asArray(typeValue).some((entry) => cleanText(entry).toLowerCase() === "recipe");
}

function collectRecipeNodes(value, nodes = []) {
  if (!value) {
    return nodes;
  }

  if (Array.isArray(value)) {
    for (const entry of value) {
      collectRecipeNodes(entry, nodes);
    }
    return nodes;
  }

  if (typeof value !== "object") {
    return nodes;
  }

  if (hasRecipeType(value["@type"])) {
    nodes.push(value);
  }

  if (value["@graph"]) {
    collectRecipeNodes(value["@graph"], nodes);
  }

  return nodes;
}

function pickBestRecipeNode(nodes) {
  return nodes
    .slice()
    .sort((left, right) => {
      const leftScore =
        (asArray(left.recipeIngredient).length > 0 ? 2 : 0) +
        (asArray(left.recipeInstructions).length > 0 ? 2 : 0) +
        (cleanText(left.description) ? 1 : 0);
      const rightScore =
        (asArray(right.recipeIngredient).length > 0 ? 2 : 0) +
        (asArray(right.recipeInstructions).length > 0 ? 2 : 0) +
        (cleanText(right.description) ? 1 : 0);
      return rightScore - leftScore;
    })[0] ?? null;
}

function parseIsoDurationToMinutes(value) {
  if (typeof value !== "string" || !value.startsWith("P")) {
    return null;
  }

  const match = value.match(/P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/i);
  if (!match) {
    return null;
  }

  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const total = days * 24 * 60 + hours * 60 + minutes;
  return total > 0 ? total : null;
}

function formatMinutes(totalMinutes) {
  if (typeof totalMinutes !== "number" || !Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return null;
  }

  if (totalMinutes < 60) {
    return `${Math.round(totalMinutes)} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`;
}

function extractInstructions(value, steps = [], equipment = new Set()) {
  if (!value) {
    return { steps, equipment };
  }

  if (typeof value === "string") {
    const text = cleanText(value);
    if (text) {
      steps.push({
        step_number: steps.length + 1,
        text,
        detail: null,
        duration_text: null,
        temperature_text: null
      });
    }
    return { steps, equipment };
  }

  if (Array.isArray(value)) {
    for (const entry of value) {
      extractInstructions(entry, steps, equipment);
    }
    return { steps, equipment };
  }

  if (typeof value !== "object") {
    return { steps, equipment };
  }

  if (cleanText(value.name) && hasRecipeType(value["@type"]) === false && /HowToSection/i.test(String(value["@type"] ?? ""))) {
    extractInstructions(value.itemListElement, steps, equipment);
    return { steps, equipment };
  }

  for (const tool of asArray(value.tool)) {
    const toolName = firstString(tool?.name, tool);
    if (toolName) {
      equipment.add(toolName);
    }
  }

  const text = firstString(value.text, value.name);
  if (text) {
    steps.push({
      step_number: steps.length + 1,
      text,
      detail: firstString(value.description),
      duration_text: formatMinutes(parseIsoDurationToMinutes(value.timeRequired ?? value.duration)),
      temperature_text: firstString(value.temperature?.name, value.temperature)
    });
  }

  if (value.itemListElement) {
    extractInstructions(value.itemListElement, steps, equipment);
  }

  return { steps, equipment };
}

function extractAggregateRating(value) {
  if (!value || typeof value !== "object") {
    return {
      ratingValue: null,
      ratingCount: null,
      ratingScale: null
    };
  }

  const ratingValue = Number(value.ratingValue ?? value.rating ?? null);
  const ratingCount = Number(value.ratingCount ?? value.reviewCount ?? null);
  const bestRating = Number(value.bestRating ?? 5);

  return {
    ratingValue: Number.isFinite(ratingValue) ? ratingValue : null,
    ratingCount: Number.isFinite(ratingCount) ? ratingCount : null,
    ratingScale: Number.isFinite(bestRating) ? bestRating : null
  };
}

export async function fetchSourcePage(sourceUrl, options = {}) {
  const response = await fetch(sourceUrl, {
    method: "GET",
    redirect: "follow",
    headers: {
      Accept: "text/html,application/xhtml+xml",
      "User-Agent": options.userAgent ?? DEFAULT_USER_AGENT
    }
  });

  const html = await response.text();
  return {
    url: response.url,
    status: response.status,
    html
  };
}

export function extractHostedRecipeSnapshot(html, sourceUrl, fallback = {}) {
  const jsonLdBlocks = parseJsonLdBlocks(html);
  const recipeNode = pickBestRecipeNode(collectRecipeNodes(jsonLdBlocks));
  const { steps, equipment } = extractInstructions(recipeNode?.recipeInstructions ?? []);
  const aggregateRating = extractAggregateRating(recipeNode?.aggregateRating);

  const prepTimeMinutes = parseIsoDurationToMinutes(recipeNode?.prepTime);
  const cookTimeMinutes = parseIsoDurationToMinutes(recipeNode?.cookTime);
  const derivedTotalTimeMinutes = [prepTimeMinutes, cookTimeMinutes]
    .filter((value) => value != null)
    .reduce((sum, value) => sum + value, 0);
  const totalTimeMinutes = parseIsoDurationToMinutes(recipeNode?.totalTime) ?? (derivedTotalTimeMinutes > 0 ? derivedTotalTimeMinutes : null);

  const ingredients = asArray(recipeNode?.recipeIngredient)
    .map((entry) => cleanText(entry))
    .filter(Boolean);

  const recipeCategory = uniqueText(asArray(recipeNode?.recipeCategory).map((entry) => cleanText(entry)));
  const keywords = uniqueText(
    asArray(recipeNode?.keywords)
      .flatMap((entry) => String(entry).split(","))
      .map((entry) => cleanText(entry))
  );
  const suitableForDiet = uniqueText(
    asArray(recipeNode?.suitableForDiet).map((entry) => {
      const text = cleanText(entry);
      const tail = text.split("/").pop();
      return tail?.replace(/Diet$/i, "").trim() ?? text;
    })
  );

  return {
    title: firstString(recipeNode?.name, fallback.title),
    summary:
      firstString(
        recipeNode?.description,
        extractMetaTag(html, "description"),
        extractMetaTag(html, "og:description", "property"),
        fallback.summary
      ) ?? null,
    canonicalUrl:
      firstString(
        recipeNode?.url,
        recipeNode?.mainEntityOfPage?.["@id"],
        extractMetaTag(html, "og:url", "property"),
        sourceUrl
      ) ?? sourceUrl,
    imageUrl:
      resolveImageUrl(recipeNode?.image) ??
      firstString(extractMetaTag(html, "og:image", "property"), fallback.imageUrl),
    authorName: firstString(recipeNode?.author?.name, recipeNode?.author, fallback.authorName),
    publisherName:
      firstString(
        recipeNode?.publisher?.name,
        extractMetaTag(html, "og:site_name", "property"),
        fallback.publisherName
      ) ?? null,
    recipeCuisine: firstString(recipeNode?.recipeCuisine, fallback.recipeCuisine),
    recipeCategory,
    keywords,
    suitableForDiet,
    yieldText: firstString(recipeNode?.recipeYield, fallback.yieldText),
    timeText: formatMinutes(totalTimeMinutes) ?? firstString(fallback.timeText),
    prepTimeMinutes,
    cookTimeMinutes,
    totalTimeMinutes,
    ingredients,
    instructions: steps,
    equipment: [...equipment],
    ratingValue: aggregateRating.ratingValue,
    ratingCount: aggregateRating.ratingCount,
    ratingScale: aggregateRating.ratingScale,
    rawSchema: recipeNode ?? {}
  };
}

function uniqueText(values) {
  return [...new Set(values.filter(Boolean))];
}

export function buildNormalizationInputFromSnapshot(snapshot, sourceMeta = {}) {
  const lines = [
    `Title: ${snapshot.title ?? sourceMeta.title ?? "unknown"}`,
    `Publisher: ${sourceMeta.publisherName ?? snapshot.publisherName ?? "unknown"}`,
    `Source URL: ${snapshot.canonicalUrl ?? sourceMeta.sourceUrl ?? "unknown"}`,
    `Cuisine: ${snapshot.recipeCuisine ?? "unknown"}`,
    `Categories: ${snapshot.recipeCategory.join(", ") || "unknown"}`,
    `Keywords: ${snapshot.keywords.join(", ") || "unknown"}`,
    `Suitable For Diet: ${snapshot.suitableForDiet.join(", ") || "unknown"}`,
    `Quality Score: ${sourceMeta.qualityScore ?? "unknown"}`,
    `Source Rating: ${snapshot.ratingValue ?? "unknown"} / ${snapshot.ratingScale ?? "unknown"}`,
    `Review Count: ${snapshot.ratingCount ?? "unknown"}`,
    `Yield: ${snapshot.yieldText ?? "unknown"}`,
    `Time: ${snapshot.timeText ?? "unknown"}`,
    "",
    "Summary:",
    snapshot.summary ?? "unknown",
    "",
    "Ingredients:"
  ];

  for (const ingredient of snapshot.ingredients) {
    lines.push(`- ${ingredient}`);
  }

  lines.push("", "Instructions:");

  if (snapshot.instructions.length === 0) {
    lines.push("unknown");
  } else {
    for (const step of snapshot.instructions) {
      lines.push(`${step.step_number}. ${step.text}`);
    }
  }

  return lines.join("\n");
}

export function deriveHostedContentStatus(snapshot) {
  if (snapshot.instructions.length >= 2 && snapshot.ingredients.length >= 3) {
    return "hosted_snapshot";
  }

  if (snapshot.instructions.length > 0 || snapshot.ingredients.length > 0) {
    return "needs_review";
  }

  return "external_only";
}
