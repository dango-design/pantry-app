import { readdirSync, readFileSync } from 'node:fs'
import postgres from 'postgres'
import { describe, expect, it } from 'vitest'
import { directSql, env } from './helpers'

// Checks on the migration files and on the database they produce.
// The baseline checks these at the end of its own run. These tests check them
// again after every migration, so a later file cannot quietly undo them.

const MIGRATIONS_DIR = 'supabase/migrations'
const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort()

/** The file's SQL with `--` comments removed, like scripts/db-apply.sh reads it. */
function sqlOf(file: string) {
  return readFileSync(`${MIGRATIONS_DIR}/${file}`, 'utf8').replace(/--.*$/gm, '')
}

describe('migration files', () => {
  it.each(files)('%s follows the rules in supabase/README.md', (file) => {
    expect(file).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/)
    const version = file.slice(0, 14)
    const sql = sqlOf(file)
    const statements = sql.split(';').map((s) => s.trim()).filter(Boolean)

    // One transaction, so a failure changes nothing
    expect(statements[0]).toMatch(/^begin$/i)
    expect(statements.at(-1)).toMatch(/^commit$/i)

    // Records its own version with a plain insert, so a second run fails
    const insert = sql.match(/insert\s+into\s+pantry_private\.schema_migrations\s*\(version\)\s*values\s*\('(\d{14})'\)\s*([^;]*);/i)
    expect(insert, 'the file must insert its version into pantry_private.schema_migrations').not.toBeNull()
    expect(insert![1]).toBe(version)
    expect(insert![2], 'no "on conflict": a second run must fail').toBe('')

    // The same refusals as scripts/db-apply.sh
    expect(sql, 'the public schema belongs to the other app').not.toMatch(/(^|[^a-z_])public\.[a-z_"]/im)
    expect(sql.replace(/\n/g, ' '), 'a trigger on auth.users would run for every app').not.toMatch(/create[^;]*trigger[^;]*on +auth\.users/i)
  })

  it('every file has been applied to the local database, and nothing else', async () => {
    const sql = directSql()
    const applied = await sql<{ version: string }[]>`select version from pantry_private.schema_migrations order by version`
    expect(applied.map((r) => r.version)).toEqual(files.map((f) => f.slice(0, 14)))
  })

  it.each(files)('running %s a second time fails and changes nothing', async (file) => {
    // A connection of its own, because the failed transaction is left open
    const sql = postgres(env.dbUrl, { max: 1, onnotice: () => {} })
    try {
      const before = await sql`select count(*)::int as n from pantry_private.schema_migrations`
      await expect(sql.unsafe(readFileSync(`${MIGRATIONS_DIR}/${file}`, 'utf8'))).rejects.toThrow()
      await sql`rollback`.catch(() => {})
      const after = await sql`select count(*)::int as n from pantry_private.schema_migrations`
      expect(after[0].n).toBe(before[0].n)
    } finally {
      await sql.end()
    }
  })
})

describe('the database after all migrations', () => {
  const sql = directSql()

  it('creates nothing in the public schema', async () => {
    const objects = await sql`
      select c.relname as name from pg_class c where c.relnamespace = 'public'::regnamespace
      union all
      select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace`
    expect(objects.map((o) => o.name)).toEqual([])
  })

  it('has row-level security on every pantry table', async () => {
    const off = await sql`
      select c.oid::regclass::text as name from pg_class c
      where c.relnamespace in ('pantry'::regnamespace, 'pantry_private'::regnamespace)
      and c.relkind in ('r', 'p') and not c.relrowsecurity`
    expect(off.map((t) => t.name)).toEqual([])
  })

  it('gives anon (not signed in) no access to anything pantry', async () => {
    const problems = await sql`
      select 'schema ' || n.nspname as what from pg_namespace n
      where n.nspname in ('pantry', 'pantry_private') and has_schema_privilege('anon', n.oid, 'usage')
      union all
      select 'table ' || c.oid::regclass from pg_class c
      where c.relnamespace in ('pantry'::regnamespace, 'pantry_private'::regnamespace)
      and c.relkind in ('r', 'p', 'v', 'm')
      and has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger')
      union all
      select 'function ' || p.oid::regprocedure from pg_proc p
      where p.pronamespace in ('pantry'::regnamespace, 'pantry_private'::regnamespace)
      and has_function_privilege('anon', p.oid, 'execute')`
    expect(problems.map((p) => p.what)).toEqual([])
  })

  it('pins search_path on every pantry function', async () => {
    const unpinned = await sql`
      select p.oid::regprocedure::text as name from pg_proc p
      where p.pronamespace in ('pantry'::regnamespace, 'pantry_private'::regnamespace)
      and not coalesce(p.proconfig @> array['search_path=""'], false)`
    expect(unpinned.map((f) => f.name)).toEqual([])
  })

  // A SECURITY DEFINER function skips row-level security. Each one a signed-in
  // user can call must check who is calling. Adding one to this list means
  // reviewing it for that.
  it('lets signed-in users call only the reviewed SECURITY DEFINER functions', async () => {
    const callable = await sql`
      select p.oid::regprocedure::text as name from pg_proc p
      where p.pronamespace in ('pantry'::regnamespace, 'pantry_private'::regnamespace)
      and p.prosecdef and has_function_privilege('authenticated', p.oid, 'execute')`
    expect(callable.map((f) => f.name).sort()).toEqual([
      'pantry.ensure_user_setup()',
      'pantry.join_household_by_invite(text)',
      'pantry.leave_household()',
      'pantry.set_household_member_role(uuid,text)',
      'pantry.transfer_household_ownership(uuid)',
      'pantry_private.is_household_admin(uuid)',
      'pantry_private.is_household_member(uuid)',
      'pantry_private.owns_household(uuid)',
    ])
  })

  // A grant with no policy for that command can never match a row, so it only
  // hides a mistake. The baseline grants a command only where a policy exists.
  it('has a policy for every command granted to signed-in users', async () => {
    const missing = await sql`
      select c.oid::regclass::text || ' ' || priv as what
      from pg_class c
      cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as priv
      where c.relnamespace = 'pantry'::regnamespace and c.relkind = 'r'
      and has_table_privilege('authenticated', c.oid, priv)
      and not exists (
        select 1 from pg_policies pol
        where pol.schemaname = 'pantry' and pol.tablename = c.relname
        and pol.cmd in (priv, 'ALL')
        and (pol.roles @> array['authenticated']::name[] or pol.roles @> array['public']::name[])
      )
      order by 1`
    expect(missing.map((m) => m.what)).toEqual([])
  })

  it('sends realtime changes for the tables the app subscribes to', async () => {
    const tables = await sql`
      select tablename from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'pantry' order by 1`
    expect(tables.map((t) => t.tablename)).toEqual([
      'allergy_profiles',
      'allergy_saved_products',
      'allergy_scans',
      'food_items',
      'household_members',
      'meal_plan_entries',
      'recipes',
      'shopping_list_items',
      'staples',
    ])
  })
})
