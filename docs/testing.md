Testing and Coverage

Unit Tests
- Run all app/unit tests: `npm run test`
- Run coverage for critical modules: `npm run test:coverage`

Edge Function Tests (Deno)
- Run Edge tests: `deno task test:edge`
- Generate Edge coverage: `deno task coverage:edge`

Database Tests (pgTAP)
- Run DB tests: `supabase test db`
  - Uses SQL files in `supabase/tests/`.

Coverage Targets
- Critical mobile modules (API + agent logging + shared types) are enforced at 90% in Vitest.
- Edge Functions and DB logic are covered via Deno + pgTAP test suites.
