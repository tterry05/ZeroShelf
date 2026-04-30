Testing and Coverage

Fast Unit Lane
- CI runs only the fast unit lane: `npm run ci:unit`.
- Run all unit tests locally: `npm run test` or `npm run test:unit`.
- Run unit coverage for critical modules: `npm run test:unit:coverage`.
- Run the full fast local verification lane: `npm run verify:unit`.

Heavier Integration Lanes
- Run Edge Function tests: `npm run test:integration:edge` or `npm run test:edge`.
- Run DB pgTAP tests: `npm run test:integration:db` or `npm run test:db`.
- Run both heavier lanes: `npm run test:heavy`.
- Run full coverage plus heavier lanes: `npm run verify:coverage`.
- Generate Edge coverage directly with Deno: `deno task coverage:edge`.

Test Layout
- Mobile unit tests live under `tests/mobile`.
- Supabase Edge Function tests live under `tests/supabase/functions`.
- Supabase SQL/pgTAP tests live under `tests/supabase/sql`.

Coverage Targets
- Critical mobile modules (API + agent logging + shared types) are enforced at 90% in Vitest.
- Edge Functions and DB logic are covered via Deno + pgTAP test suites.
- CI intentionally does not run Edge or DB tests because they require heavier runtimes such as Deno, Docker, or local Supabase services.
