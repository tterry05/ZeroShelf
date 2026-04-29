# ZeroShelf Android UAT Report (Emulator)

Date: 2026-04-29 (America/Chicago)  
Device: Android emulator `Pixel 3a API 34 (x86_64)` (`emulator-5554`)  
Install type: `expo` dev client debug APK

## Summary

- App launches and renders the unauthenticated landing screen.
- Guest flow navigates into onboarding (`Taste & Effort` step 1/5) and renders correctly.
- **Blocking**: current `npm run android` flow on Windows can fail due to path-length limitations when building from the OneDrive workspace path.
- **Stability concern**: app experienced a native crash (`SIGSEGV`) in `libreactnative.so` (Fabric mounting) during a dev-client deep-link/open sequence while the React context was not ready.
- **Noise / UX**: dev warning overlay (“Open debugger to view warnings.”) appears repeatedly; this is dev-only noise but makes UAT hard to interpret.

## Setup / Execution Notes

- `mobile-mcp` tools were used for device discovery + launch + screenshots.
- For interaction (taps), `adb shell input tap x y` was used (mobile-mcp does not currently expose tap/typing primitives).
- To avoid Windows path-length build failures, a short-path working copy was created at `C:\zs\ZeroShelf` and builds were executed from there.
- `adb reverse tcp:8081 tcp:8081` was used to route Metro traffic to the emulator.

## Issues Found

### 1) Windows build fails due to long paths (OneDrive workspace path)

**Symptom**
- `npm run android` failed with errors like:
  - `Filename longer than 260 characters`
  - `ninja: error: manifest 'build.ninja' still dirty after 100 tries`

**Impact**
- Blocks local debug builds from the current workspace location (`C:\Users\tommy\OneDrive\Desktop\LakefrontStudios\...`).

**Workaround used**
- Create a short-path working copy and build from there (e.g. `C:\zs\ZeroShelf`).

**Proper fix (requires human/admin)**
- Enable Windows long paths globally (requires admin policy/registry access).

### 2) Dev-client deep link/open sequence can crash (native SIGSEGV in Fabric mounting)

**Symptom**
- App process crashed with:
  - `Fatal signal 11 (SIGSEGV)... tid ... (mqt_v_js)`
  - Backtrace in `libreactnative.so` around `MountingCoordinator::pullTransaction`.
- Preceded by:
  - `Tried to access onNewIntent while context is not ready` (soft exception)

**Impact**
- Non-deterministic crash risk during dev-client startup/open-intent workflows.

**Notes**
- This appears related to the React Native new architecture / Fabric mounting pipeline.
- React Native 0.82 warns that `newArchEnabled=false` is not supported anymore; disabling the new architecture is not available as a mitigation in this configuration.

### 3) Supabase write permissions cause dev warning overlays (noise)

**Symptom**
- React Native warning overlay appeared; logs included:
  - `agent_log_failed`, `permission denied for table agent_logs`
  - `runtime_issue_report_failed`, `permission denied for table runtime_issue_reports`

**Impact**
- Warning overlays degrade UAT readability (dev-only), and spams logs.

**Fix applied**
- In production builds, suppress these warnings entirely (while still disabling the sink when permission is denied).
  - File: `ZeroShelf/app/mobile/src/lib/agent-logger.ts`

## Fixes Applied (This Pass)

- Suppress `console.warn` for agent logging / issue reporting permission errors in non-dev builds:
  - `ZeroShelf/app/mobile/src/lib/agent-logger.ts`

## Remaining Blockers / Needs Human Help

- If the goal is “production ready and bug free” via automated emulator UAT:
  - We need either (a) admin-enabled Windows long paths, or (b) a permanent short-path checkout/mirror strategy for Android builds.
  - We need a decision on how to handle the dev-client/native crash risk under RN 0.82 new architecture (likely requires dependency upgrades, upstream fix, or repro isolation).
- `mobile-mcp` currently lacks tap/type primitives, so UAT interactions require `adb input ...` scripting (fragile without UI element discovery/accessibility IDs).

