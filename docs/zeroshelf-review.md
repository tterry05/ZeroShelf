# ZeroShelf Review

Reviewed from the current monorepo state, with focus on `app/mobile`, shared package code, and Supabase functions.

## Overall take

ZeroShelf is using current Expo-era tooling: Expo Router, Expo 55, React 19, RN 0.83, Secure Store, Auth Session, Web Browser, Image, and Expo config-based env handling. The app is not old in framework terms.

The bigger issue is architecture. The product looks like a polished solo-built prototype that grew into a full app without enough separation of concerns. The UI layer is decent, but the state, API, and backend completion flow are carrying too much logic in a few very large files.

## What looks good

- Modern Expo stack, no obvious legacy navigation setup.
- Shared UI primitives and a centralized theme are consistent.
- Expo auth and secure storage are wired in a reasonable modern way.
- No dependency cycles detected in the main app graph.

## What looks off

- `app/mobile/src/state/app-state.tsx` is a god file.
  - auth bootstrap
  - session recovery
  - preset persistence
  - inventory parsing
  - plan completion
  - task toggles
  - logging and error reporting
- `app/mobile/src/lib/api.ts` is also too large and mixes:
  - type mapping
  - query helpers
  - recommendation scoring
  - plan retrieval
  - save/update flows
- `supabase/functions/request-plan-completion/index.ts` is very dense.
  - request validation
  - entitlement checks
  - candidate ranking
  - grocery generation
  - persistence
  - completion lifecycle management
- The paywall flow is not complete; the app admits the native billing flow still needs SDK wiring.
- The product copy is still partly internal/spec-like instead of user-facing.

## What feels overbuilt

- Heavy custom tracing/logging for a small app surface.
- Multiple layers of abstraction around plan completion and recommendation selection.
- A lot of “smart” logic in the client that could be simplified by moving more rules into one clear backend flow.
- Custom component wrappers are fine, but some of the supporting logic around them is more complex than the UI needs.

## What feels underbuilt

- Testing is very thin.
  - I only found one real test file in the repo snapshot.
  - The planner/auth/plan-completion flows are effectively not covered.
- Lint is green but includes a generated-router warning, which suggests tooling cleanup is still needed.
- Backend helper organization is uneven; some functions are nicely named but still live in very large files.

## Priority changes I would make

1. Split `app-state` into auth, planning, and session modules.
2. Split `api.ts` into smaller domain files.
3. Break the completion edge function into validation, scoring, and persistence pieces.
4. Finish or hide the premium flow until the native billing path is real.
5. Add tests around:
   - recipe-goal normalization
   - plan completion behavior
   - auth/session restore
   - plan/task state transitions
6. Clean up generated-tooling noise in lint/test config.

## Final assessment

This is a current-stack Expo app with a solid visual direction, but the codebase is carrying too much solo-founder complexity in the wrong places. If I were taking ownership, I would keep the framework choices and aggressively simplify the state and backend layers before adding more features.
