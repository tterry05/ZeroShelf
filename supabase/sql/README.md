Supabase SQL Source Layout

This folder is the readable source-of-truth for RPCs, functions, and triggers.
Migrations remain in `supabase/migrations/` for deployment, but SQL should be
authored or reviewed here first for clarity.

Structure
- rpcs/: public RPCs and catalog/public wrappers
- functions/: internal and catalog functions (ops, catalog)
- triggers/: trigger definitions
- types/: enum/type definitions

Workflow
1) Edit or add SQL files here.
2) Generate a migration (manual or via a build script when added).
3) Keep migrations and these source files in sync.
