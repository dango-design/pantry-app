-- Tables for syncing every pantry screen between devices
--
-- Why
--   Until now the web app kept staples, the meal plan and the allergy data in
--   the browser only. The shared data layer (packages/data) syncs every
--   collection through Supabase, so phone and web show the same household.
--
-- What this file creates
--   Five tables in `pantry`, each owned by a household:
--     staples                  products the household keeps in stock
--     meal_plan_entries        recipes planned for a day and a meal
--     allergy_profiles         people the allergy checker protects
--     allergy_saved_products   products saved as safe or to avoid
--     allergy_scans            recent barcode checks (the app keeps 50)
--   Each has a uuid primary key. The app makes the ids itself, so a row can be
--   created offline and sent later. Each has created_at and updated_at, an
--   index on household_id and the usual updated_at trigger.
--
-- What this file changes
--   pantry.food_items gets one nullable column, gtin: the barcode as a
--   14-digit GTIN, which the allergy check reads. Existing rows keep null.
--
-- Row-level security
--   Every new table allows select, insert, update and delete to members of
--   the row's household only, checked with pantry_private.is_household_member.
--   Updates also check the new row, so a row cannot be moved to a household
--   the person is not in. `authenticated` gets only those four commands and
--   `anon` gets nothing.
--
-- Realtime
--   The five tables join the supabase_realtime publication. The app
--   subscribes to inserts and updates filtered by household_id, which the
--   rows carry. Replica identity stays at the default (primary key). Realtime
--   does not apply row-level security to delete events, so a delete event can
--   only be trusted to carry the id. The app listens for deletes without a
--   filter and removes the row with that id if it has it. Setting replica
--   identity full would put whole deleted rows into those unchecked events,
--   so it is left off on purpose.
--
-- Locks
--   Creating tables takes no lock on existing tables, except a short one on
--   pantry.households and pantry.recipes for the foreign keys. Adding a
--   nullable column with no default only changes the catalog. If a lock
--   cannot be taken within 5 seconds the file fails and nothing changes.
--
-- How to run it
--   Once, by hand: scripts/db-apply.sh apply supabase/migrations/20261128000200_sync_tables.sql
--   A second run fails at the insert below and changes nothing.

begin;

set local lock_timeout = '5s';

-- A plain insert on purpose. If this version is already recorded, the insert
-- fails and the whole file is rolled back.
insert into pantry_private.schema_migrations (version) values ('20261128000200');

-- ============================================================================
-- NEW COLUMN
-- ============================================================================

alter table pantry.food_items add column gtin text;

comment on column pantry.food_items.gtin is 'The barcode as a 14-digit GTIN. Set when the item was added by barcode; the allergy check reads it.';

-- ============================================================================
-- TABLES
-- ============================================================================

-- A product the household keeps in stock. Matched to pantry rows by name.
create table pantry.staples (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references pantry.households(id) on delete cascade,
    name text not null,
    category text not null,
    unit text not null,
    min_quantity numeric not null,
    buy_quantity numeric not null,
    daily_use numeric,
    auto_add boolean not null default true,
    counted_at timestamptz not null default now(),
    skipped_at timestamptz,
    role text check (role in ('main', 'base', 'produce', 'breakfast', 'snack', 'flavor', 'drink')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

comment on column pantry.staples.min_quantity is 'Keep at least this much, in unit. At or below it the staple needs buying.';
comment on column pantry.staples.buy_quantity is 'How much goes on the shopping list, in unit.';
comment on column pantry.staples.daily_use is 'The household''s own guess of use per day, in unit. Null: learn it from purchases.';
comment on column pantry.staples.counted_at is 'When the pantry quantities were last known to be right.';
comment on column pantry.staples.skipped_at is 'Someone took the auto-added list item off. Do not add it again until restocked.';

-- A recipe planned for one meal on one day
create table pantry.meal_plan_entries (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references pantry.households(id) on delete cascade,
    date date not null,
    slot text not null check (slot in ('breakfast', 'lunch', 'dinner')),
    recipe_id uuid not null references pantry.recipes(id) on delete cascade,
    servings numeric not null,
    status text not null default 'planned' check (status in ('planned', 'cooked', 'skipped')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

comment on column pantry.meal_plan_entries.date is 'The local calendar day of the meal.';

-- A person the allergy checker protects. They may have no account.
create table pantry.allergy_profiles (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references pantry.households(id) on delete cascade,
    name text not null,
    color text not null,
    allergens jsonb not null default '[]'::jsonb,
    custom_avoids jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

comment on column pantry.allergy_profiles.allergens is 'The verdict engine''s ProfileAllergen list.';
comment on column pantry.allergy_profiles.custom_avoids is 'The verdict engine''s CustomAvoid list. Null when the person has none set.';

-- A product saved as safe or to avoid. The app keeps one per barcode.
create table pantry.allergy_saved_products (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references pantry.households(id) on delete cascade,
    gtin text not null,
    list text not null check (list in ('safe', 'avoid')),
    name text,
    brand text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- A recent barcode check and its overall verdict
create table pantry.allergy_scans (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references pantry.households(id) on delete cascade,
    gtin text not null,
    overall text not null check (overall in ('green', 'yellow', 'red', 'unknown')),
    name text,
    brand text,
    scanned_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Every query and policy filters by household_id
create index idx_staples_household on pantry.staples (household_id);
create index idx_meal_plan_entries_household on pantry.meal_plan_entries (household_id);
create index idx_allergy_profiles_household on pantry.allergy_profiles (household_id);
create index idx_allergy_saved_products_household on pantry.allergy_saved_products (household_id);
create index idx_allergy_scans_household on pantry.allergy_scans (household_id);

-- Deleting a recipe looks up its plan entries for the cascade
create index idx_meal_plan_entries_recipe on pantry.meal_plan_entries (recipe_id);

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================

create trigger update_staples_updated_at
    before update on pantry.staples
    for each row execute function pantry.update_updated_at_column();

create trigger update_meal_plan_entries_updated_at
    before update on pantry.meal_plan_entries
    for each row execute function pantry.update_updated_at_column();

create trigger update_allergy_profiles_updated_at
    before update on pantry.allergy_profiles
    for each row execute function pantry.update_updated_at_column();

create trigger update_allergy_saved_products_updated_at
    before update on pantry.allergy_saved_products
    for each row execute function pantry.update_updated_at_column();

create trigger update_allergy_scans_updated_at
    before update on pantry.allergy_scans
    for each row execute function pantry.update_updated_at_column();

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

-- The five tables have the same rule: members of the row's household can do
-- everything with it, and nobody else can see it. The loop writes the same
-- four policies on each table.
do $$
declare
    v_table text;
begin
    foreach v_table in array array[
        'staples', 'meal_plan_entries', 'allergy_profiles', 'allergy_saved_products', 'allergy_scans'
    ] loop
        execute format('alter table pantry.%I enable row level security', v_table);

        execute format(
            'create policy "Members can view %1$s" on pantry.%1$I
                for select to authenticated
                using (pantry_private.is_household_member(household_id))',
            v_table);

        execute format(
            'create policy "Members can insert %1$s" on pantry.%1$I
                for insert to authenticated
                with check (pantry_private.is_household_member(household_id))',
            v_table);

        execute format(
            'create policy "Members can update %1$s" on pantry.%1$I
                for update to authenticated
                using (pantry_private.is_household_member(household_id))
                with check (pantry_private.is_household_member(household_id))',
            v_table);

        execute format(
            'create policy "Members can delete %1$s" on pantry.%1$I
                for delete to authenticated
                using (pantry_private.is_household_member(household_id))',
            v_table);
    end loop;
end $$;

-- ============================================================================
-- GRANTS
-- ============================================================================

-- Supabase grants API access automatically only in the public schema. Start
-- from nothing so project default privileges do not leak in, then grant the
-- four commands the policies cover.
revoke all on pantry.staples, pantry.meal_plan_entries, pantry.allergy_profiles,
    pantry.allergy_saved_products, pantry.allergy_scans
    from public, anon, authenticated, service_role;

grant select, insert, update, delete on pantry.staples to authenticated;
grant select, insert, update, delete on pantry.meal_plan_entries to authenticated;
grant select, insert, update, delete on pantry.allergy_profiles to authenticated;
grant select, insert, update, delete on pantry.allergy_saved_products to authenticated;
grant select, insert, update, delete on pantry.allergy_scans to authenticated;

-- service_role is used by server-side code and bypasses row-level security.
grant all on pantry.staples to service_role;
grant all on pantry.meal_plan_entries to service_role;
grant all on pantry.allergy_profiles to service_role;
grant all on pantry.allergy_saved_products to service_role;
grant all on pantry.allergy_scans to service_role;

-- ============================================================================
-- REALTIME
-- ============================================================================

-- A table sends changes only if it is in the supabase_realtime publication.
-- This block skips a table that is already in it, and warns instead of
-- failing if the publication does not exist or already covers every table.
do $$
declare
    v_all_tables boolean;
    v_table text;
begin
    select puballtables into v_all_tables
    from pg_catalog.pg_publication
    where pubname = 'supabase_realtime';

    if not found then
        raise warning 'Publication supabase_realtime does not exist. Realtime is not set up for the new pantry tables.';
        return;
    end if;

    if v_all_tables then
        raise notice 'Publication supabase_realtime already covers all tables. Nothing to add.';
        return;
    end if;

    foreach v_table in array array[
        'staples', 'meal_plan_entries', 'allergy_profiles', 'allergy_saved_products', 'allergy_scans'
    ] loop
        if not exists (
            select 1 from pg_catalog.pg_publication_tables
            where pubname = 'supabase_realtime'
            and schemaname = 'pantry'
            and tablename = v_table
        ) then
            execute format('alter publication supabase_realtime add table pantry.%I', v_table);
        end if;
    end loop;
end $$;

-- ============================================================================
-- CHECKS BEFORE COMMIT
-- ============================================================================

-- Fails, and undoes everything above, if the result is less locked down than
-- intended. The same checks as the baseline file.
do $$
declare
    v_problem text;
begin
    select string_agg(c.oid::regclass::text, ', ') into v_problem
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('pantry', 'pantry_private')
    and c.relkind = 'r'
    and has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger');
    if v_problem is not null then
        raise exception 'anon has privileges on: %', v_problem;
    end if;

    select string_agg(c.oid::regclass::text, ', ') into v_problem
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('pantry', 'pantry_private')
    and c.relkind = 'r'
    and not c.relrowsecurity;
    if v_problem is not null then
        raise exception 'Row-level security is off on: %', v_problem;
    end if;
end $$;

commit;
