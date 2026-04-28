# Architecture

## System Shape

ZeroShelf is intentionally Postgres-first.

- Expo is the presentation layer
- Supabase Postgres owns the catalog, plan state, scoring inputs, and queue state
- Edge Functions handle Gemini calls, source normalization, and queue processing
- `pgvector` powers semantic retrieval
- recipe compatibility is a hybrid of vector similarity and deterministic scoring

## Current Architecture

```mermaid
flowchart TD
  subgraph Client
    A[Expo mobile app]
  end

  subgraph Supabase
    B[(Postgres)]
    C[RPC functions]
    D[Triggers]
    E[Embedding queue tables]
    F[Edge Functions]
    G[pgvector indexes]
    H[pg_cron]
    I[pg_net]
  end

  subgraph External
    J[Gemini API]
    K[Recipe sources]
    L[RevenueCat]
    M[Resend future]
  end

  A --> B
  A --> C
  A --> L
  B --> D
  D --> E
  H --> I
  I --> F
  F --> J
  F --> K
  B --> G
  C --> G
  F --> B
  M -. optional .-> F
```

## Core User Flow

```mermaid
sequenceDiagram
  participant U as User
  participant A as Expo app
  participant DB as Supabase Postgres
  participant V as pgvector
  participant F as Edge Functions
  participant G as Gemini

  U->>A: Create preset and pick recipes
  A->>DB: Save draft and selected recipes
  A->>F: Request query embeddings
  F->>G: Create ingredient/style query vectors
  F-->>A: Return vectors
  A->>DB: rank_recipe_candidates(...)
  DB->>V: ANN similarity + deterministic scoring
  DB-->>A: Compatible recipe candidates
  U->>A: Finish my plan
  A->>F: request-plan-completion
  F->>DB: Load draft/preset/catalog context
  F->>G: Structured completion over bounded candidates
  F->>DB: Persist finished plan and grocery state
  DB-->>A: Finished plan bundle
```

## Embedding Pipeline

```mermaid
flowchart LR
  R[Recipe insert or update] --> T[DB trigger]
  T --> J[ops.recipe_embedding_jobs]
  H[pg_cron schedule] --> N[ops.kick_recipe_embedding_queue_worker]
  N --> W[process-embedding-queue]
  W --> Q[reserve_recipe_embedding_quota]
  Q --> G[Gemini batchEmbedContents]
  G --> W
  W --> C[catalog.recipes embedding columns]
```

## Why The Current Shape Is Correct

Latest-doc alignment:

1. `pgvector` + HNSW + cosine
   - This is aligned with Supabase’s current vector index guidance.
   - We use `vector(768)` and HNSW cosine indexes, which is within the current `vector` dimension cap for indexed HNSW usage.

2. `gemini-embedding-2` at `768` dims
   - This matches Google’s current stable embedding model docs.
   - `768` is one of the recommended output sizes.

3. Queue-based backpressure
   - Gemini rate limits are project-level, so the queue + quota windows are the right place to enforce them.
   - We no longer try to embed directly from DB triggers.

4. No nested function chain for embeddings
   - The queue worker now imports shared embedding logic directly instead of calling `recipe-embedding` over HTTP.
   - This follows Supabase’s current recommendation to prefer shared code over internal function-to-function chaining when possible.

5. ANN + filter behavior
   - Supabase warns that naive ANN filtering can under-return rows.
   - Our candidate flow widens the retrieval pool first, then applies deterministic scoring and pruning instead of relying on a tiny filtered ANN result.

## One Intentional Deviation

Supabase now has first-party queues built on `pgmq`.

We are not using `pgmq` for the recipe embedding path right now because we need:
- one logical job per recipe
- dedupe by `recipe_id`
- refresh coalescing when a recipe changes while already processing
- queue stats tied to the recipe job ledger

That makes a purpose-built queue table acceptable here. If ZeroShelf adds more generic background jobs later, `pgmq` is the likely next default.

## Current Risks

- Recipe import quality still depends on source availability and structured markup quality.
- Hosted recipe content coverage is uneven across publishers.
- Vector quality depends on the normalized ingredient layer staying clean.
- Queue scheduling still depends on environment setup for `pg_cron`, `pg_net`, and worker secrets.

## Source Verification Notes

This doc was checked against current official docs for:
- Supabase `pgvector`
- Supabase HNSW index guidance
- Supabase Queues / `pgmq`
- Supabase scheduling Edge Functions with `pg_cron` + `pg_net`
- Supabase nested Edge Function guidance
- Gemini Embedding 2 docs
- Gemini rate-limit docs
