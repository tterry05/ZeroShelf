create table if not exists ops.recipe_import_runs (
  id uuid primary key default gen_random_uuid(),
  source_name text not null,
  source_key text not null,
  status text not null default 'running',
  initiated_by text not null default 'manual_cli',
  config_json jsonb not null default '{}'::jsonb,
  stats_json jsonb not null default '{}'::jsonb,
  notes text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ops.recipe_import_run_items (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references ops.recipe_import_runs(id) on delete cascade,
  external_recipe_id text not null,
  source_url text,
  recipe_title text,
  status text not null,
  recipe_id uuid references catalog.recipes(id) on delete set null,
  notes text,
  payload_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (run_id, external_recipe_id)
);

create index if not exists idx_recipe_import_runs_source_started
  on ops.recipe_import_runs(source_key, started_at desc);

create index if not exists idx_recipe_import_run_items_run_status
  on ops.recipe_import_run_items(run_id, status, created_at desc);

create index if not exists idx_recipe_import_run_items_recipe
  on ops.recipe_import_run_items(recipe_id)
  where recipe_id is not null;

drop trigger if exists trg_recipe_import_runs_updated_at on ops.recipe_import_runs;
create trigger trg_recipe_import_runs_updated_at
before update on ops.recipe_import_runs
for each row
execute function ops.set_updated_at();

drop trigger if exists trg_recipe_import_run_items_updated_at on ops.recipe_import_run_items;
create trigger trg_recipe_import_run_items_updated_at
before update on ops.recipe_import_run_items
for each row
execute function ops.set_updated_at();

alter table ops.recipe_import_runs enable row level security;
alter table ops.recipe_import_run_items enable row level security;
