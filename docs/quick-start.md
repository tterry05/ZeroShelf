# Quick Start

This is the fastest path to run ZeroShelf locally and understand the moving parts.

## What ZeroShelf Is

ZeroShelf is a recipe-planning app where the user picks recipes they actually want, then the system guides them toward compatible additions that reuse the same grocery base and minimizes stranded ingredients.

The core loop is:
1. create a preset
2. pick anchor recipes
3. see compatibility-driven suggestions
4. finish the plan
5. review the hosted recipe details and grocery list
6. start and track the active plan

## Current Stack

- Mobile app: Expo Router + React Native + Redux Toolkit
- Backend: Supabase Postgres + RPC + RLS + triggers
- Vectors: `pgvector`
- Background embedding flow: Postgres queue + `pg_cron` + Edge Function worker
- AI: Gemini
- Billing: RevenueCat
- Email/webhook direction: Resend-ready, not the core planning path

## Local Run

From the repo root:

```bash
npm install
npm run verify
npm start
```

For native builds:

```bash
npm run android
npm run ios
npm run prebuild
```

## Minimum Environment

You need real values for:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`
- `THEMEALDB_API_KEY` or `PUNCHFORK_API_KEY` depending on import path
- RevenueCat public keys

Full setup details live in:
- [operations/setup-and-release.md](</C:/Users/tommy/OneDrive/Desktop/LakefrontStudios/ZeroShelf/docs/operations/setup-and-release.md>)

## Most Important Commands

```bash
npm run verify
npm run db:push
npm run deploy:functions
npm run queue:drain
npm run import:punchfork -- --limit 12 --per-query-limit 6 --min-rating 82
npm run import:verify -- --source-key punchfork
```

## Mental Model

```mermaid
flowchart LR
  U[User picks recipes] --> M[Expo app]
  M --> DB[Supabase Postgres]
  DB --> V[pgvector search]
  DB --> Q[Embedding queue]
  Q --> W[process-embedding-queue]
  W --> G[Gemini]
  DB --> C[Plan completion RPC flow]
  C --> G
  DB --> R[Hosted recipes and grocery state]
```

## What To Read Next

- System overview: [architecture.md](</C:/Users/tommy/OneDrive/Desktop/LakefrontStudios/ZeroShelf/docs/architecture.md>)
- Current implementation status: [operations/current-state.md](</C:/Users/tommy/OneDrive/Desktop/LakefrontStudios/ZeroShelf/docs/operations/current-state.md>)
- Import pipeline: [operations/recipe-import-runbook.md](</C:/Users/tommy/OneDrive/Desktop/LakefrontStudios/ZeroShelf/docs/operations/recipe-import-runbook.md>)
- Product strategy: [product/positioning.md](</C:/Users/tommy/OneDrive/Desktop/LakefrontStudios/ZeroShelf/docs/product/positioning.md>)
