import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

function readLocalEnv() {
  const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env");
  if (!existsSync(envPath)) {
    return {};
  }

  return Object.fromEntries(
    readFileSync(envPath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const [key, ...rest] = line.split("=");
        return [key.trim(), rest.join("=").trim()];
      })
  );
}

const localEnv = readLocalEnv();

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL ?? localEnv.SUPABASE_URL ?? localEnv.EXPO_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ??
  process.env.SUPABASE_SECRET_KEY ??
  localEnv.SUPABASE_SERVICE_ROLE_KEY ??
  localEnv.SUPABASE_SECRET_KEY;
const supabasePublishableKey =
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  localEnv.SUPABASE_PUBLISHABLE_KEY ??
  localEnv.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  localEnv.SUPABASE_ANON_KEY;

const clientKey = supabaseServiceRoleKey ?? supabasePublishableKey;

if (!supabaseUrl || !clientKey) {
  throw new Error("Missing SUPABASE_URL and either a service-role or publishable Supabase key for semantic search smoke testing.");
}

const supabase = createClient(supabaseUrl, clientKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const checks = [
  {
    query: "protein meal prep chicken bowl",
    expectIncludes: "Chicken Taco Bowls"
  },
  {
    query: "ground turkey batch dinner",
    expectIncludes: "Turkey Chili"
  },
  {
    query: "use up tortillas with broth",
    expectIncludes: "Tortilla Soup"
  }
];

if (!supabaseServiceRoleKey) {
  const { error: signInError } = await supabase.auth.signInAnonymously();
  if (signInError) {
    throw new Error(`Anonymous auth failed: ${signInError.message}`);
  }
}

for (const check of checks) {
  const { data: embeddingPayload, error: embeddingError } = await supabase.functions.invoke("query-embedding", {
    body: { query: check.query }
  });

  if (embeddingError) {
    throw new Error(`query-embedding failed: ${embeddingError.message}`);
  }

  const embedding = embeddingPayload?.embedding;
  if (!Array.isArray(embedding) || embedding.length === 0) {
    throw new Error(`No embedding returned for query: ${check.query}`);
  }

  const { data: matches, error: matchError } = await supabase.rpc("match_recipes", {
    query_embedding: embedding,
    match_count: 5
  });

  if (matchError) {
    throw new Error(`match_recipes failed: ${matchError.message}`);
  }

  const titles = Array.isArray(matches) ? matches.map((row) => row.title) : [];
  if (!titles.some((title) => title?.includes(check.expectIncludes))) {
    throw new Error(
      `Semantic search check failed for "${check.query}". Expected a top match containing "${check.expectIncludes}". Received: ${titles.join(", ")}`
    );
  }

  console.log(`PASS ${check.query}`);
  console.log(`TOP: ${titles.join(" | ")}`);
}

await supabase.auth.signOut();
