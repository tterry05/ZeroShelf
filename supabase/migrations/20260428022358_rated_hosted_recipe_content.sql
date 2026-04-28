do $$
begin
  if not exists (select 1 from pg_type where typname = 'recipe_content_status') then
    create type recipe_content_status as enum ('external_only', 'hosted_snapshot', 'needs_review');
  end if;
end
$$;

alter table catalog.recipes
  add column if not exists publisher_name text,
  add column if not exists publisher_url text,
  add column if not exists quality_score numeric(8,4),
  add column if not exists quality_score_source text,
  add column if not exists source_rating_value numeric(8,4),
  add column if not exists source_rating_count integer,
  add column if not exists source_rating_scale numeric(8,4),
  add column if not exists hosted_content_status recipe_content_status not null default 'external_only';

create table if not exists catalog.recipe_contents (
  recipe_id uuid primary key references catalog.recipes(id) on delete cascade,
  content_status recipe_content_status not null default 'external_only',
  content_source text not null default 'unknown',
  author_name text,
  attribution_text text,
  yield_text text,
  time_text text,
  hero_description text,
  ingredient_groups jsonb not null default '[]'::jsonb,
  instruction_steps jsonb not null default '[]'::jsonb,
  equipment_items text[] not null default '{}',
  storage_notes text,
  raw_schema jsonb not null default '{}'::jsonb,
  fetched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recipe_contents_ingredient_groups_array check (jsonb_typeof(ingredient_groups) = 'array'),
  constraint recipe_contents_instruction_steps_array check (jsonb_typeof(instruction_steps) = 'array'),
  constraint recipe_contents_raw_schema_object check (jsonb_typeof(raw_schema) = 'object')
);

create index if not exists idx_recipes_quality_score
  on catalog.recipes (quality_score desc nulls last)
  where quality_score is not null;

create index if not exists idx_recipes_hosted_content_status
  on catalog.recipes (hosted_content_status);

create index if not exists idx_recipe_contents_status
  on catalog.recipe_contents (content_status);

drop trigger if exists trg_recipe_contents_updated_at on catalog.recipe_contents;
create trigger trg_recipe_contents_updated_at
before update on catalog.recipe_contents
for each row execute function ops.set_updated_at();

alter table catalog.recipe_contents enable row level security;

drop policy if exists catalog_recipe_contents_read on catalog.recipe_contents;
create policy catalog_recipe_contents_read
on catalog.recipe_contents
for select
to authenticated
using (true);

revoke all on table catalog.recipe_contents from anon;
grant select on table catalog.recipe_contents to authenticated, service_role;

create or replace function public.rank_recipe_candidates(
  p_ingredient_query_embedding vector(768),
  p_style_query_embedding vector(768),
  p_selected_recipe_ids uuid[] default array[]::uuid[],
  p_inventory_ingredient_ids uuid[] default array[]::uuid[],
  p_baseline_items text[] default array[]::text[],
  p_cuisine_tags text[] default array[]::text[],
  p_goal_tags text[] default array[]::text[],
  p_match_count integer default 8
)
returns table (
  recipe_id uuid,
  title text,
  source_url text,
  meal_role meal_role,
  ingredient_distance double precision,
  style_distance double precision,
  ingredient_overlap_count integer,
  inventory_overlap_count integer,
  new_items_count integer,
  dish_type_overlap_count integer,
  complementary_variety_score numeric,
  package_fit_score numeric,
  compatibility_score numeric,
  fit_summary text,
  reason_json jsonb
)
language sql
stable
as $$
  with normalized_context as (
    select
      coalesce(
        (
          select array_agg(distinct lower(trim(value)))
          from unnest(coalesce(p_baseline_items, array[]::text[])) as value
          where trim(value) <> ''
        ),
        array[]::text[]
      ) as baseline_items,
      coalesce(
        (
          select array_agg(distinct lower(trim(value)))
          from unnest(coalesce(p_cuisine_tags, array[]::text[])) as value
          where trim(value) <> ''
        ),
        array[]::text[]
      ) as cuisine_tags,
      coalesce(
        (
          select array_agg(distinct lower(trim(value)))
          from unnest(coalesce(p_goal_tags, array[]::text[])) as value
          where trim(value) <> ''
        ),
        array[]::text[]
      ) as goal_tags,
      coalesce(p_inventory_ingredient_ids, array[]::uuid[]) as inventory_ingredient_ids,
      coalesce(p_selected_recipe_ids, array[]::uuid[]) as selected_recipe_ids
  ),
  selected_ingredient_ids as (
    select coalesce(array_agg(distinct ri.normalized_ingredient_id), array[]::uuid[]) as ids
    from catalog.recipe_ingredients ri
    join normalized_context ctx on true
    where ri.recipe_id = any(ctx.selected_recipe_ids)
      and ri.normalized_ingredient_id is not null
  ),
  selected_dish_tags as (
    select coalesce(array_agg(distinct lower(dish.tag)), array[]::text[]) as tags
    from catalog.recipes r
    join normalized_context ctx on true
    left join lateral unnest(coalesce(r.dish_type_tags, array[]::text[])) as dish(tag) on true
    where r.id = any(ctx.selected_recipe_ids)
      and dish.tag is not null
  ),
  selected_source_categories as (
    select coalesce(array_agg(distinct lower(r.source_category)), array[]::text[]) as categories
    from catalog.recipes r
    join normalized_context ctx on true
    where r.id = any(ctx.selected_recipe_ids)
      and r.source_category is not null
  ),
  selected_demand as (
    select
      ri.normalized_ingredient_id,
      sum(coalesce(ri.normalized_quantity_base, 0)) as total_quantity_base
    from catalog.recipe_ingredients ri
    join normalized_context ctx on true
    where ri.recipe_id = any(ctx.selected_recipe_ids)
      and ri.normalized_ingredient_id is not null
    group by ri.normalized_ingredient_id
  ),
  ingredient_matches as (
    select
      r.id as recipe_id,
      r.ingredient_embedding <=> p_ingredient_query_embedding as ingredient_distance
    from catalog.recipes r
    join catalog.recipe_sources s on s.id = r.source_id
    join normalized_context ctx on true
    where r.ingredient_embedding is not null
      and r.is_selectable = true
      and s.status = 'active'
      and not (r.id = any(ctx.selected_recipe_ids))
    order by r.ingredient_embedding <=> p_ingredient_query_embedding
    limit greatest(p_match_count * 8, 64)
  ),
  style_matches as (
    select
      r.id as recipe_id,
      r.embedding <=> p_style_query_embedding as style_distance
    from catalog.recipes r
    join catalog.recipe_sources s on s.id = r.source_id
    join normalized_context ctx on true
    where r.embedding is not null
      and r.is_selectable = true
      and s.status = 'active'
      and not (r.id = any(ctx.selected_recipe_ids))
    order by r.embedding <=> p_style_query_embedding
    limit greatest(p_match_count * 8, 64)
  ),
  fallback_matches as (
    select r.id as recipe_id
    from catalog.recipes r
    join catalog.recipe_sources s on s.id = r.source_id
    join normalized_context ctx on true
    where r.is_selectable = true
      and s.status = 'active'
      and not (r.id = any(ctx.selected_recipe_ids))
    order by
      coalesce(r.quality_score, 0) desc,
      r.meal_prep_score desc,
      r.updated_at desc
    limit greatest(p_match_count * 4, 24)
  ),
  candidate_pool as (
    select recipe_id from ingredient_matches
    union
    select recipe_id from style_matches
    union
    select recipe_id from fallback_matches
  ),
  best_sku as (
    select distinct on (normalized_ingredient_id)
      normalized_ingredient_id,
      package_quantity_base
    from catalog.retail_skus
    where package_quantity_base is not null
      and package_quantity_base > 0
    order by normalized_ingredient_id, last_known_price_cents nulls last, package_quantity_base asc
  ),
  candidate_rows as (
    select
      r.id,
      r.title,
      r.source_url,
      r.source_category,
      r.meal_role,
      r.meal_prep_score,
      r.cuisine_tags,
      r.goal_tags,
      r.dish_type_tags,
      r.quality_score,
      r.hosted_content_status,
      coalesce(im.ingredient_distance, 1.35) as ingredient_distance,
      coalesce(sm.style_distance, 1.35) as style_distance
    from candidate_pool cp
    join catalog.recipes r on r.id = cp.recipe_id
    left join ingredient_matches im on im.recipe_id = r.id
    left join style_matches sm on sm.recipe_id = r.id
  ),
  scored_candidates as (
    select
      cr.id as recipe_id,
      cr.title,
      cr.source_url,
      cr.meal_role,
      cr.ingredient_distance,
      cr.style_distance,
      cr.quality_score,
      cr.hosted_content_status,
      ingredient_metrics.ingredient_overlap_count,
      ingredient_metrics.inventory_overlap_count,
      ingredient_metrics.new_items_count,
      dish_metrics.dish_type_overlap_count,
      dish_metrics.complementary_variety_score,
      ingredient_metrics.package_fit_score,
      case
        when ingredient_metrics.ingredient_overlap_count > 0
          and dish_metrics.dish_type_overlap_count > 0
          and cr.style_distance < 0.14
        then 1.0
        when ingredient_metrics.ingredient_overlap_count >= 3
          and cr.source_category is not null
          and lower(cr.source_category) = any(source_categories.categories)
        then 0.45
        else 0.0
      end as duplicate_penalty,
      preference_metrics.cuisine_overlap,
      preference_metrics.goal_overlap,
      case
        when jsonb_array_length(raw_reasons.reason_json) > 0 then raw_reasons.reason_json
        else jsonb_build_array(
          jsonb_build_object(
            'kind', 'low_new_item_count',
            'title', 'Practical Fit',
            'body', 'Fits the current draft without opening too many extra grocery packages.'
          )
        )
      end as reason_json
    from candidate_rows cr
    join normalized_context ctx on true
    join selected_ingredient_ids selected_ids on true
    join selected_dish_tags selected_tags on true
    join selected_source_categories source_categories on true
    left join lateral (
      select
        count(distinct cir.ingredient_key) filter (
          where cir.normalized_ingredient_id is not null
            and cir.normalized_ingredient_id = any(selected_ids.ids)
        )::integer as ingredient_overlap_count,
        count(distinct cir.ingredient_key) filter (
          where cir.normalized_ingredient_id is not null
            and cir.normalized_ingredient_id = any(ctx.inventory_ingredient_ids)
        )::integer as inventory_overlap_count,
        count(distinct cir.ingredient_key) filter (
          where not (
            cir.display_name = any(ctx.baseline_items)
            or (cir.normalized_ingredient_id is not null and cir.normalized_ingredient_id = any(selected_ids.ids))
            or (cir.normalized_ingredient_id is not null and cir.normalized_ingredient_id = any(ctx.inventory_ingredient_ids))
          )
        )::integer as new_items_count,
        coalesce(avg(
          case
            when cir.display_name = any(ctx.baseline_items) then 0.98
            when cir.normalized_ingredient_id is not null
              and cir.normalized_ingredient_id = any(selected_ids.ids)
            then 1.0
            when cir.normalized_ingredient_id is not null
              and cir.normalized_ingredient_id = any(ctx.inventory_ingredient_ids)
            then 1.0
            when cir.normalized_ingredient_id is null then 0.35
            when bs.package_quantity_base is null then 0.45
            else least(
              1.0,
              greatest(
                0.0,
                (coalesce(sd.total_quantity_base, 0) + cir.quantity_base) / nullif(bs.package_quantity_base, 0)
              )
            )
          end
        ), 1.0)::numeric(12,8) as package_fit_score
      from (
        select
          coalesce(ri.normalized_ingredient_id::text, 'name:' || md5(lower(coalesce(ni.display_name, ri.raw_text)))) as ingredient_key,
          ri.normalized_ingredient_id,
          lower(coalesce(ni.display_name, ri.raw_text)) as display_name,
          greatest(coalesce(ri.normalized_quantity_base, 0), 0) as quantity_base
        from catalog.recipe_ingredients ri
        left join catalog.normalized_ingredients ni
          on ni.id = ri.normalized_ingredient_id
        where ri.recipe_id = cr.id
      ) as cir
      left join best_sku bs
        on bs.normalized_ingredient_id = cir.normalized_ingredient_id
      left join selected_demand sd
        on sd.normalized_ingredient_id = cir.normalized_ingredient_id
    ) as ingredient_metrics on true
    left join lateral (
      select
        count(distinct lower(dish.tag)) filter (where lower(dish.tag) = any(selected_tags.tags))::integer as dish_type_overlap_count,
        case
          when ingredient_metrics.ingredient_overlap_count = 0 then 0::numeric
          when count(distinct lower(dish.tag)) = 0 then 0.55::numeric
          else greatest(
            0::numeric,
            1 - (
              count(distinct lower(dish.tag)) filter (where lower(dish.tag) = any(selected_tags.tags))::numeric
              / nullif(count(distinct lower(dish.tag))::numeric, 0)
            )
          )
        end::numeric(12,8) as complementary_variety_score
      from unnest(coalesce(cr.dish_type_tags, array[]::text[])) as dish(tag)
    ) as dish_metrics on true
    left join lateral (
      select
        case
          when cardinality(ctx.cuisine_tags) = 0 then 0::numeric
          else (
            select count(*)
            from unnest(coalesce(cr.cuisine_tags, array[]::text[])) as cuisine_tag(tag)
            where lower(cuisine_tag.tag) = any(ctx.cuisine_tags)
          )::numeric / cardinality(ctx.cuisine_tags)::numeric
        end::numeric(12,8) as cuisine_overlap,
        case
          when cardinality(ctx.goal_tags) = 0 then 0::numeric
          else (
            select count(*)
            from unnest(coalesce(cr.goal_tags, array[]::text[])) as goal_tag(tag)
            where lower(goal_tag.tag) = any(ctx.goal_tags)
          )::numeric / cardinality(ctx.goal_tags)::numeric
        end::numeric(12,8) as goal_overlap
    ) as preference_metrics on true
    left join lateral (
      select
        (case
          when ingredient_metrics.inventory_overlap_count > 0 then jsonb_build_array(
            jsonb_build_object(
              'kind', 'premium_inventory_use',
              'title', 'Uses Current Ingredients',
              'body', 'Pulls from ingredients you already logged so the plan actually works with what is on hand.'
            )
          )
          else '[]'::jsonb
        end) ||
        (case
          when ingredient_metrics.ingredient_overlap_count > 0 then jsonb_build_array(
            jsonb_build_object(
              'kind', 'ingredient_similarity',
              'title', 'Same Grocery Base',
              'body', 'Reuses core ingredients already in your draft so the next recipe leans on the same grocery run.'
            )
          )
          else '[]'::jsonb
        end) ||
        (case
          when ingredient_metrics.ingredient_overlap_count > 0
            and dish_metrics.complementary_variety_score >= 0.45
          then jsonb_build_array(
            jsonb_build_object(
              'kind', 'complementary_variety',
              'title', 'Different Meal, Same Core Ingredients',
              'body', 'Shares core groceries with your draft but changes the meal shape so the plan stays interesting.'
            )
          )
          else '[]'::jsonb
        end) ||
        (case
          when ingredient_metrics.package_fit_score >= 0.70 then jsonb_build_array(
            jsonb_build_object(
              'kind', 'package_fit',
              'title', 'Better Package Fit',
              'body', 'Uses a larger share of the same grocery packages, which lowers the odds of stranded leftovers.'
            )
          )
          else '[]'::jsonb
        end) ||
        (case
          when coalesce(cr.meal_prep_score, 0) >= 0.65 then jsonb_build_array(
            jsonb_build_object(
              'kind', 'meal_prep',
              'title', 'Meal Prep Fit',
              'body', 'One cook can cover multiple meals, which helps you cook less often without losing variety.'
            )
          )
          else '[]'::jsonb
        end) ||
        (case
          when coalesce(cr.quality_score, 0) >= 80 then jsonb_build_array(
            jsonb_build_object(
              'kind', 'grocery_reuse',
              'title', 'Higher Confidence Pick',
              'body', 'This recipe also clears a stronger quality bar, so compatibility does not force you into a weaker meal.'
            )
          )
          else '[]'::jsonb
        end) ||
        (case
          when ingredient_metrics.new_items_count <= 3 then jsonb_build_array(
            jsonb_build_object(
              'kind', 'low_new_item_count',
              'title', 'Low New Item Count',
              'body', 'Adds only a small number of new ingredients, which keeps the plan easier to finish cleanly.'
            )
          )
          else '[]'::jsonb
        end) as reason_json
    ) as raw_reasons on true
  )
  select
    sc.recipe_id,
    sc.title,
    sc.source_url,
    sc.meal_role,
    sc.ingredient_distance,
    sc.style_distance,
    sc.ingredient_overlap_count,
    sc.inventory_overlap_count,
    sc.new_items_count,
    sc.dish_type_overlap_count,
    sc.complementary_variety_score,
    sc.package_fit_score,
    (
      greatest(0::numeric, 1 - sc.ingredient_distance::numeric) * 5.0 +
      greatest(0::numeric, 1 - sc.style_distance::numeric) * 1.35 +
      sc.ingredient_overlap_count::numeric * 2.5 +
      sc.inventory_overlap_count::numeric * 2.15 +
      sc.complementary_variety_score * 2.35 +
      sc.package_fit_score * 3.15 +
      sc.cuisine_overlap * 1.10 +
      sc.goal_overlap * 1.55 +
      coalesce(candidate_rows.meal_prep_score, 0)::numeric * 1.30 +
      coalesce(sc.quality_score, 0)::numeric / 100 * 1.65 +
      case
        when sc.hosted_content_status = 'hosted_snapshot' then 0.55
        when sc.hosted_content_status = 'needs_review' then -0.35
        else 0
      end -
      sc.new_items_count::numeric * 0.85 -
      sc.duplicate_penalty * 3.50
    )::numeric(12,8) as compatibility_score,
    coalesce(sc.reason_json -> 0 ->> 'body', 'Fits the current draft without opening too many extra grocery packages.') as fit_summary,
    sc.reason_json
  from scored_candidates sc
  join candidate_rows on candidate_rows.id = sc.recipe_id
  order by compatibility_score desc, sc.ingredient_distance asc, sc.style_distance asc
  limit greatest(p_match_count, 1);
$$;

revoke all on function public.rank_recipe_candidates(vector(768), vector(768), uuid[], uuid[], text[], text[], text[], integer)
from public, anon, authenticated;

grant execute on function public.rank_recipe_candidates(vector(768), vector(768), uuid[], uuid[], text[], text[], text[], integer)
to authenticated, service_role;
