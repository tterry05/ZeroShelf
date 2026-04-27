const supabaseUrl = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ??
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing SUPABASE_URL and a Supabase API key for semantic search smoke testing.");
}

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

async function invokeFunction(name, body) {
  const response = await fetch(`${supabaseUrl}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
      apikey: supabaseKey
    },
    body: JSON.stringify(body)
  });

  const payload = await response.json();
  if (!response.ok || payload?.error) {
    throw new Error(payload?.error ?? `Function ${name} failed with status ${response.status}`);
  }

  return payload;
}

async function callRpc(name, body) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
      apikey: supabaseKey
    },
    body: JSON.stringify(body)
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.message ?? `RPC ${name} failed with status ${response.status}`);
  }

  return payload;
}

for (const check of checks) {
  const { embedding } = await invokeFunction("query-embedding", {
    query: check.query
  });

  if (!Array.isArray(embedding) || embedding.length === 0) {
    throw new Error(`No embedding returned for query: ${check.query}`);
  }

  const matches = await callRpc("match_recipes", {
    query_embedding: embedding,
    match_count: 5
  });

  const titles = Array.isArray(matches) ? matches.map((row) => row.title) : [];
  if (!titles.some((title) => title?.includes(check.expectIncludes))) {
    throw new Error(
      `Semantic search check failed for "${check.query}". Expected a top match containing "${check.expectIncludes}". Received: ${titles.join(", ")}`
    );
  }

  console.log(`PASS ${check.query}`);
  console.log(`TOP: ${titles.join(" | ")}`);
}
