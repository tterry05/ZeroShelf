import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

async function formatInvokeError(error) {
  if (!error) return "Unknown error";

  const message = error?.message ? String(error.message) : String(error);
  const status = error?.context?.status ?? error?.context?.statusCode;

  let bodyText;
  const maybeResponse = error?.context;
  if (maybeResponse && typeof maybeResponse.clone === "function") {
    try {
      bodyText = await maybeResponse.clone().text();
    } catch {
      // ignore
    }
  }

  const parts = [message];
  if (status) parts.push(`status=${status}`);
  if (bodyText) parts.push(`body=${bodyText}`);
  return parts.join(" | ");
}

function readLocalEnv() {
  const envPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env");
  if (!existsSync(envPath)) {
    return {};
  }

  const normalizeEnvValue = (rawValue) => {
    const value = String(rawValue ?? "").trim();
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === `"` && last === `"`) || (first === `'` && last === `'`)) {
      return value.slice(1, -1);
    }
    return value;
  };

  return Object.fromEntries(
    readFileSync(envPath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const [key, ...rest] = line.split("=");
        return [key.trim(), normalizeEnvValue(rest.join("="))];
      })
  );
}

function readSupabaseProjectRef() {
  const projectRefPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "supabase", ".temp", "project-ref");
  if (!existsSync(projectRefPath)) return undefined;
  return readFileSync(projectRefPath, "utf8").trim() || undefined;
}

function tryGetSupabaseKeysFromCli(projectRef) {
  try {
    const raw = execFileSync(
      "supabase",
      ["projects", "api-keys", "--project-ref", projectRef, "-o", "json"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
    );

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return {};

    const anonJwt = parsed.find((k) => k?.id === "anon" && typeof k?.api_key === "string")?.api_key;
    const serviceRoleJwt = parsed.find((k) => k?.id === "service_role" && typeof k?.api_key === "string")?.api_key;
    return { anonJwt, serviceRoleJwt };
  } catch {
    return {};
  }
}

function decodeJwtRole(token) {
  if (typeof token !== "string") return undefined;
  const parts = token.split(".");
  if (parts.length < 2) return undefined;
  try {
    const payloadJson = Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const payload = JSON.parse(payloadJson);
    return payload?.role;
  } catch {
    return undefined;
  }
}

const localEnv = readLocalEnv();

const projectRef = readSupabaseProjectRef();
const cliKeys = projectRef ? tryGetSupabaseKeysFromCli(projectRef) : {};

const supabaseUrl =
  process.env.SUPABASE_URL ??
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  localEnv.SUPABASE_URL ??
  localEnv.EXPO_PUBLIC_SUPABASE_URL ??
  (projectRef ? `https://${projectRef}.supabase.co` : undefined);

const supabaseServiceRoleKeyRaw =
  process.env.SUPABASE_SERVICE_ROLE_KEY ??
  process.env.SUPABASE_SECRET_KEY ??
  localEnv.SUPABASE_SERVICE_ROLE_KEY ??
  localEnv.SUPABASE_SECRET_KEY;

// Prefer CLI-derived legacy JWT when the env provides the new `sb_secret_*` format.
const supabaseServiceRoleKey =
  (typeof supabaseServiceRoleKeyRaw === "string" &&
  supabaseServiceRoleKeyRaw.trim().startsWith("sb_secret_") &&
  typeof cliKeys.serviceRoleJwt === "string"
    ? cliKeys.serviceRoleJwt
    : supabaseServiceRoleKeyRaw) ?? cliKeys.serviceRoleJwt;
const supabasePublishableKey =
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  localEnv.SUPABASE_PUBLISHABLE_KEY ??
  localEnv.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  localEnv.SUPABASE_ANON_KEY ??
  cliKeys.anonJwt;

const smokeEmail = process.env.SUPABASE_SMOKE_EMAIL ?? localEnv.SUPABASE_SMOKE_EMAIL;
const smokePassword = process.env.SUPABASE_SMOKE_PASSWORD ?? localEnv.SUPABASE_SMOKE_PASSWORD;

const isServiceRoleJwt = (value) => typeof value === "string" && value.trim().startsWith("eyJ");
const isClientKey = (value) =>
  typeof value === "string" &&
  (value.trim().startsWith("eyJ") || value.trim().startsWith("sb_publishable_") || value.trim().startsWith("sb_anon_"));

const serviceRoleJwt = isServiceRoleJwt(supabaseServiceRoleKey) ? supabaseServiceRoleKey : undefined;
const clientPublishableKey = isClientKey(supabasePublishableKey) ? supabasePublishableKey : undefined;

const clientKey = serviceRoleJwt ?? clientPublishableKey;

if (!supabaseUrl || !clientKey) {
  const details = [
    supabaseUrl ? null : "SUPABASE_URL missing",
    supabaseServiceRoleKey && !serviceRoleJwt ? "SUPABASE_SERVICE_ROLE_KEY is not a service_role JWT (looks like sb_secret_...)" : null,
    supabasePublishableKey && !clientPublishableKey ? "Publishable/anon key is not a supported client key" : null,
    !supabaseServiceRoleKey && !supabasePublishableKey ? "No Supabase key found in env/.env" : null
  ]
    .filter(Boolean)
    .join("; ");

  throw new Error(
    `Missing SUPABASE_URL and a JWT Supabase key (anon or service_role) for semantic search smoke testing.${details ? ` ${details}` : ""}`
  );
}

const clientRole = decodeJwtRole(clientKey);
if (clientRole) {
  console.log(`Using Supabase key role: ${clientRole}`);
} else if (typeof clientKey === "string" && clientKey.startsWith("sb_")) {
  console.log("Using Supabase key: sb_* (non-JWT)");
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

async function main() {
  if (!serviceRoleJwt) {
    if (smokeEmail && smokePassword) {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: smokeEmail, password: smokePassword });
      if (signInError) {
        throw new Error(`Password auth failed: ${signInError.message}`);
      }
    } else {
      const { error: signInError } = await supabase.auth.signInAnonymously();
      if (signInError) {
        throw new Error(
          `Auth failed: ${signInError.message}. Provide SUPABASE_SMOKE_EMAIL/SUPABASE_SMOKE_PASSWORD in .env, or run with a service_role JWT key.`
        );
      }
    }
  }

  for (const check of checks) {
    const { data: embeddingPayload, error: embeddingError } = await supabase.functions.invoke("query-embedding", {
      body: { query: check.query }
    });

    if (embeddingError) {
      throw new Error(`query-embedding failed: ${await formatInvokeError(embeddingError)}`);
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
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  try {
    await supabase.auth.signOut();
  } catch {
    // ignore
  }
  // Give Node a tick to flush/close cleanly (helps avoid libuv assertions on Windows).
  await new Promise((resolve) => setTimeout(resolve, 25));
}
