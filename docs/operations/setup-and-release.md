# ZeroShelf Setup And Release

This document is the operational checklist for getting the current ZeroShelf codebase running with real services.

## What exists now

- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run verify`
- `.github/workflows/ci.yml`
- `.github/workflows/eas-build.yml`
- `app/mobile/eas.json`
- `app/mobile/app.config.ts`

CI is now real. It installs dependencies and runs typecheck, lint, and tests on push, pull request, and manual dispatch.

The EAS workflow is manual only. It does not deploy automatically. It is meant to be triggered when you explicitly want an Android, iOS, or combined cloud build.

## GitHub setup

### Repository secrets

Create these in GitHub Actions secrets:

- `EXPO_TOKEN`

`EXPO_TOKEN` is required by the manual EAS build workflow.

### Repository variables

Create these in GitHub Actions repository variables:

- `EAS_PROJECT_ID`
- `IOS_BUNDLE_IDENTIFIER`
- `ANDROID_PACKAGE_NAME`

These are read by `app/mobile/app.config.ts` and the EAS build workflow.

## Local prerequisites

Install and verify:

- Node 22+
- Supabase CLI
- Expo / EAS access

Commands:

```bash
npm ci
npm run verify
supabase login
npx eas-cli@latest whoami
```

## Expo and EAS

The current app config is environment-driven. Do not hardcode the bundle identifiers in source unless you are certain they are final.

### Required local / EAS variables

Set these in your local `.env` for development and also on EAS where appropriate:

- `EAS_PROJECT_ID`
- `IOS_BUNDLE_IDENTIFIER`
- `ANDROID_PACKAGE_NAME`
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY`
- `EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY`
- `EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID`

### EAS first-run requirements

Expo's CI docs require one successful local EAS build per platform before non-interactive CI builds are reliable. That first run handles project initialization, build profile setup, native identifiers, and credentials.

Do this once from `app/mobile`:

```bash
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile preview
```

If iOS is not ready yet, do Android first, but the GitHub Action will still need that same first-time setup before non-interactive iOS builds succeed.

### EAS environments

EAS supports three standard environments:

- `development`
- `preview`
- `production`

Set the app-facing variables on EAS itself for each environment. Do not rely on GitHub Actions env vars for `EXPO_PUBLIC_*` values. EAS remote builds resolve their own environment sets.

### Manual GitHub cloud builds

Once EAS is initialized and the variables above exist, trigger:

- `Actions -> EAS Build -> Run workflow`

Inputs:

- `platform`: `android`, `ios`, or `all`
- `profile`: `development`, `preview`, or `production`
- `wait_for_build`: `true` or `false`

## Supabase

### Project setup

1. Create the project.
2. Copy the project ref into:
   `SUPABASE_PROJECT_REF`
3. Copy the API values into:
   `SUPABASE_URL`
   `SUPABASE_ANON_KEY`
   `SUPABASE_SERVICE_ROLE_KEY`
   `EXPO_PUBLIC_SUPABASE_URL`
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Do not add `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The mobile app should only ship the publishable key. Keep `SUPABASE_ANON_KEY` server-side for Supabase tooling and Edge Function auth verification only.

### Auth configuration

Enable:

- anonymous auth
- email auth
- email confirmation on for magic-link verification

Add redirect URLs that match the mobile scheme:

- `zeroshelf://**`

New users should use the guest onboarding flow first. Account creation happens on the final onboarding step.

### Push schema and functions

```bash
supabase link --project-ref <your-project-ref>
npm run db:push
npm run deploy:functions
```

### Function secrets

Set at minimum:

- `GEMINI_API_KEY`
- `GEMINI_PRIMARY_MODEL`
- `GEMINI_BACKGROUND_MODEL`
- `GEMINI_EMBEDDING_MODEL`
- `GEMINI_EMBEDDING_DIMENSIONS`

Recommended command:

```bash
supabase secrets set --env-file .env
```

### Current architecture note

The app is Postgres-first:

- recipe search uses `pgvector`
- embeddings are refreshed from Postgres-triggered jobs
- plan completion runs through Supabase Edge Functions
- the client is mostly orchestration and presentation

## Gemini

Current runtime defaults in code:

- primary inference: `gemini-3-flash-preview`
- background inference: `gemini-3.1-flash-lite-preview`
- embeddings: `gemini-embedding-2`
- embedding dimensions: `768`

Why this matters:

- `gemini-3-flash-preview` is the fast structured-output workhorse
- the background model is cheaper for normalization and non-blocking work
- Google documents `gemini-embedding-2` as supporting flexible dimensions from `128` to `3072`, with `768`, `1536`, and `3072` as the recommended sizes
- the current embedding flow is intentionally sized for `vector(768)` in Postgres to keep storage and ANN index cost down
- `gemini-embedding-2` auto-normalizes truncated dimensions such as `768`, so the helper does not manually renormalize Embedding 2 vectors

Important caveat:

- `gemini-embedding-2` is incompatible with `gemini-embedding-001`
- if you switch an existing catalog from `001` to `2`, re-embed the entire recipe catalog before mixing results
- `taskType` is not supported on `gemini-embedding-2`, so the task hint now has to live in the embedding prompt text instead

For now, keep the whole stack on one embedding model at a time.

## Resend

Resend is not wired into the app yet, but the setup path is straightforward.

Create:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`

Also:

1. verify the sending domain in Resend
2. create a sending key for production
3. create a webhook endpoint when you are ready to track deliveries, bounces, and complaints

Suggested ZeroShelf uses:

- purchase receipts
- plan completion emails
- upgrade / billing notifications
- broken-source review alerts

Current status:

- documented only
- no active Resend function or template pipeline in repo yet

## RevenueCat

The app now assumes RevenueCat is the billing direction. The old external checkout URL assumption has been removed.

Set up in RevenueCat:

1. create the project
2. create iOS and Android apps
3. create the `premium` entitlement
4. create an offering that maps to the paid plan
5. copy keys into:
   `EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY`
   `EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY`
   `REVENUECAT_SECRET_API_KEY`
   `REVENUECAT_WEBHOOK_SECRET`

Operational notes:

- Expo development builds are required for real purchase testing
- RevenueCat's Expo docs use `react-native-purchases` and `react-native-purchases-ui`
- web billing is separate from native billing

Current status:

- env placeholders added and the mobile app now checks for RevenueCat public config instead of a checkout URL
- no RevenueCat SDK integration code yet
- no webhook receiver yet

## Quality gates

Run these before pushing:

```bash
npm run typecheck
npm run lint
npm run test
npm run verify
```

Live semantic search check after Supabase is deployed:

```bash
npm run import:verify
```

## What still needs implementation

These are still open even after the current pass:

- RevenueCat SDK integration in the mobile app
- Resend email functions and templates
- a live GitHub Actions workflow for Supabase deploys
- real production bundle/package identifiers
- first successful local EAS build per target platform
- expanded semantic-search smoke checks after real catalog import

## Source links

- Expo CI builds: https://docs.expo.dev/build/building-on-ci/
- EAS CLI: https://docs.expo.dev/eas/cli/
- EAS environments: https://docs.expo.dev/eas/environment-variables/
- Supabase function deploys: https://supabase.com/docs/guides/functions/deploy
- Supabase automatic embeddings: https://supabase.com/docs/guides/ai/automatic-embeddings
- Supabase semantic search example: https://supabase.com/docs/guides/functions/examples/semantic-search
- RevenueCat Expo install: https://www.revenuecat.com/docs/getting-started/installation/expo
- Resend API intro: https://resend.com/docs/api-reference/introduction
- Resend webhooks: https://resend.com/docs/webhooks/introduction
- Gemini embeddings: https://ai.google.dev/gemini-api/docs/embeddings
