// Row-level security tests for the pantry schema, run in PGlite (Postgres
// compiled to WebAssembly) so they need no Supabase project and no Docker.
//
// supabaseStub.sql stands in for Supabase's roles, auth.users, auth.uid() and
// the realtime publication. Then every migration file runs in order. A test
// acts as a user by switching to the authenticated role with that user's id
// in request.jwt.claim.sub, which is what PostgREST does on Supabase.

import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const root = path.resolve(__dirname, '..')
const migrationsDir = path.join(root, 'migrations')
const migrationFiles = readdirSync(migrationsDir)
  .filter((name) => /^\d{14}_.+\.sql$/.test(name))
  .sort()

const ALICE = '00000000-0000-4000-8000-00000000000a'
const BOB = '00000000-0000-4000-8000-00000000000b'
const CAROL = '00000000-0000-4000-8000-00000000000c'

let db: PGlite
let aliceHousehold: string
let bobHousehold: string

/** Runs `fn` as the signed-in user, then goes back to the superuser */
async function asUser<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const claims = JSON.stringify({ sub: userId, email: `${userId.slice(-1)}@example.com`, role: 'authenticated' })
  await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)`, [userId, claims])
  await db.exec('set role authenticated')
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
    await db.query(`select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)`)
  }
}

/** The error message of a query that must fail, or null if it succeeded */
async function errorOf(sql: string, params: unknown[] = []): Promise<string | null> {
  try {
    await db.query(sql, params)
    return null
  } catch (error) {
    return (error as Error).message
  }
}

async function count(sql: string, params: unknown[] = []): Promise<number> {
  const result = await db.query<{ n: number }>(`select count(*)::int as n from (${sql}) q`, params)
  return result.rows[0]!.n
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync(path.join(__dirname, 'supabaseStub.sql'), 'utf8'))
  for (const file of migrationFiles) {
    await db.exec(readFileSync(path.join(migrationsDir, file), 'utf8'))
  }

  for (const id of [ALICE, BOB, CAROL]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${id}@example.com`])
  }
  aliceHousehold = await asUser(ALICE, async () => (await db.query<{ id: string }>('select pantry.ensure_user_setup() as id')).rows[0]!.id)
  bobHousehold = await asUser(BOB, async () => (await db.query<{ id: string }>('select pantry.ensure_user_setup() as id')).rows[0]!.id)

  // Carol joins Alice's household with its invite code
  const { rows } = await db.query<{ invite_code: string }>('select invite_code from pantry.households where id = $1', [aliceHousehold])
  await asUser(CAROL, async () => {
    await db.query('select pantry.ensure_user_setup()')
    await db.query('select pantry.join_household_by_invite($1)', [rows[0]!.invite_code])
  })
}, 60_000)

afterAll(async () => {
  await db?.close()
})

describe('migrations', () => {
  it('records every file in the ledger', async () => {
    const { rows } = await db.query<{ version: string }>('select version from pantry_private.schema_migrations order by version')
    expect(rows.map((r) => r.version)).toEqual(migrationFiles.map((name) => name.slice(0, 14)))
  })

  it('refuses to run the sync tables file a second time', async () => {
    const file = migrationFiles.find((name) => name.includes('sync_tables'))!
    let message: string | null = null
    try {
      await db.exec(readFileSync(path.join(migrationsDir, file), 'utf8'))
    } catch (error) {
      message = (error as Error).message
    }
    expect(message).toMatch(/duplicate key/)
    // Nothing changed: still one staples table with no rows
    await db.exec('rollback').catch(() => {})
    expect(await count('select * from pantry.staples')).toBe(0)
  })

  it('adds the synced tables to the realtime publication', async () => {
    const { rows } = await db.query<{ tablename: string }>(
      `select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'pantry'`
    )
    expect(rows.map((r) => r.tablename).sort()).toEqual([
      'allergy_profiles', 'allergy_saved_products', 'allergy_scans', 'food_items',
      'household_members', 'meal_plan_entries', 'recipes', 'shopping_list_items', 'staples',
    ])
  })

  it('gives anon nothing on the new tables', async () => {
    const { rows } = await db.query<{ ok: boolean }>(
      `select bool_or(has_table_privilege('anon', ('pantry.' || t)::regclass, 'select, insert, update, delete')) as ok
       from unnest(array['staples','meal_plan_entries','allergy_profiles','allergy_saved_products','allergy_scans']) t`
    )
    expect(rows[0]!.ok).toBe(false)
  })
})

const NEW_TABLES: Array<{ table: string; columns: string; values: (household: string) => unknown[] }> = [
  {
    table: 'staples',
    columns: 'household_id, name, category, unit, min_quantity, buy_quantity',
    values: (h) => [h, 'Milk', 'dairy', 'gal', 1, 2],
  },
  {
    table: 'allergy_profiles',
    columns: 'household_id, name, color, allergens',
    values: (h) => [h, 'Sam', '#3E7CB1', JSON.stringify([{ id: 'peanut', severity: 'severe' }])],
  },
  {
    table: 'allergy_saved_products',
    columns: 'household_id, gtin, list',
    values: (h) => [h, '00012345678905', 'safe'],
  },
  {
    table: 'allergy_scans',
    columns: 'household_id, gtin, overall',
    values: (h) => [h, '00012345678905', 'green'],
  },
]

function insertSql(table: string, columns: string) {
  const placeholders = columns.split(',').map((_, i) => `$${i + 1}`).join(', ')
  return `insert into pantry.${table} (${columns}) values (${placeholders}) returning id`
}

describe.each(NEW_TABLES)('pantry.$table', ({ table, columns, values }) => {
  let aliceRow: string

  it('lets a member insert, read, update and delete their household’s rows', async () => {
    await asUser(ALICE, async () => {
      const inserted = await db.query<{ id: string }>(insertSql(table, columns), values(aliceHousehold))
      aliceRow = inserted.rows[0]!.id
      expect(await count(`select * from pantry.${table} where id = $1`, [aliceRow])).toBe(1)
      const updated = await db.query(`update pantry.${table} set created_at = created_at where id = $1 returning id`, [aliceRow])
      expect(updated.rows).toHaveLength(1)
    })
    // Carol is in the same household
    await asUser(CAROL, async () => {
      expect(await count(`select * from pantry.${table} where id = $1`, [aliceRow])).toBe(1)
    })
  })

  it('shows a non-member nothing and lets them change nothing', async () => {
    await asUser(BOB, async () => {
      expect(await count(`select * from pantry.${table}`)).toBe(0)
      const updated = await db.query(`update pantry.${table} set created_at = now() where id = $1 returning id`, [aliceRow])
      expect(updated.rows).toHaveLength(0)
      const deleted = await db.query(`delete from pantry.${table} where id = $1 returning id`, [aliceRow])
      expect(deleted.rows).toHaveLength(0)
    })
    expect(await count(`select * from pantry.${table} where id = $1`, [aliceRow])).toBe(1)
  })

  it('refuses an insert into another household', async () => {
    await asUser(BOB, async () => {
      expect(await errorOf(insertSql(table, columns), values(aliceHousehold))).toMatch(/row-level security/)
    })
  })

  it('refuses moving a row into another household', async () => {
    await asUser(BOB, async () => {
      const own = await db.query<{ id: string }>(insertSql(table, columns), values(bobHousehold))
      const message = await errorOf(`update pantry.${table} set household_id = $1 where id = $2`, [aliceHousehold, own.rows[0]!.id])
      expect(message).toMatch(/row-level security/)
    })
  })

  it('lets a member delete a row', async () => {
    await asUser(CAROL, async () => {
      const deleted = await db.query(`delete from pantry.${table} where id = $1 returning id`, [aliceRow])
      expect(deleted.rows).toHaveLength(1)
    })
  })
})

describe('pantry.meal_plan_entries', () => {
  it('belongs to the household and goes when its recipe is deleted', async () => {
    const recipe = await asUser(ALICE, async () => {
      const r = await db.query<{ id: string }>(
        `insert into pantry.recipes (household_id, name, created_by) values ($1, 'Tacos', $2) returning id`,
        [aliceHousehold, ALICE]
      )
      const recipeId = r.rows[0]!.id
      await db.query(
        `insert into pantry.meal_plan_entries (household_id, date, slot, recipe_id, servings) values ($1, '2026-12-01', 'dinner', $2, 4)`,
        [aliceHousehold, recipeId]
      )
      return recipeId
    })

    await asUser(BOB, async () => {
      expect(await count('select * from pantry.meal_plan_entries')).toBe(0)
      const message = await errorOf(
        `insert into pantry.meal_plan_entries (household_id, date, slot, recipe_id, servings) values ($1, '2026-12-01', 'dinner', $2, 4)`,
        [aliceHousehold, recipe]
      )
      expect(message).toMatch(/row-level security/)
    })

    await asUser(CAROL, async () => {
      expect(await count('select * from pantry.meal_plan_entries')).toBe(1)
      await db.query('delete from pantry.recipes where id = $1', [recipe])
      expect(await count('select * from pantry.meal_plan_entries')).toBe(0)
    })
  })
})

// What the sync layer sends. It writes a new row with insert and a changed
// row with update. It does not use upsert (insert ... on conflict do update),
// because Postgres checks the INSERT policy's WITH CHECK on the proposed row
// even when the row already exists, and the food_items INSERT policy requires
// added_by = the current user. The first test shows that refusal.
describe('writes the sync layer sends', () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const insertMilk = `insert into pantry.food_items (id, household_id, name, category, quantity, quantity_unit, original_quantity,
      storage_location, expiration_date, expiration_source, added_by, added_via, gtin)
    values ($1, $2, 'Milk', 'dairy', $4, 'gal', 1, 'refrigerator', '2026-12-10', 'calculated', $3, 'barcode', '00012345678905')`

  it('refuses an upsert of a food item another member added', async () => {
    await asUser(ALICE, async () => {
      await db.query(insertMilk, [id, aliceHousehold, ALICE, 1])
    })
    await asUser(CAROL, async () => {
      const message = await errorOf(`${insertMilk} on conflict (id) do update set quantity = excluded.quantity`, [id, aliceHousehold, ALICE, 0.5])
      expect(message).toMatch(/row-level security/)
    })
  })

  it('lets one member update a food item another member added', async () => {
    await asUser(CAROL, async () => {
      const result = await db.query<{ quantity: string; added_by: string; gtin: string }>(
        'update pantry.food_items set quantity = 0.5 where id = $1 returning quantity, added_by, gtin',
        [id]
      )
      expect(result.rows[0]).toMatchObject({ added_by: ALICE, gtin: '00012345678905' })
      expect(Number(result.rows[0]!.quantity)).toBe(0.5)
    })
  })

  it('refuses a food item that claims another person added it', async () => {
    await asUser(CAROL, async () => {
      const message = await errorOf(insertMilk, ['33333333-3333-4333-8333-333333333333', aliceHousehold, ALICE, 1])
      expect(message).toMatch(/row-level security/)
    })
  })

  it('refuses a non-member’s upsert onto another household’s row', async () => {
    const id = '22222222-2222-4222-8222-222222222222'
    await asUser(ALICE, async () => {
      await db.query(
        `insert into pantry.staples (id, household_id, name, category, unit, min_quantity, buy_quantity)
         values ($1, $2, 'Eggs', 'dairy', 'count', 6, 12)`,
        [id, aliceHousehold]
      )
    })
    await asUser(BOB, async () => {
      // Claiming his own household on the new row does not let him take Alice's
      const message = await errorOf(
        `insert into pantry.staples (id, household_id, name, category, unit, min_quantity, buy_quantity)
         values ($1, $2, 'Eggs', 'dairy', 'count', 0, 0)
         on conflict (id) do update set min_quantity = excluded.min_quantity, household_id = excluded.household_id`,
        [id, bobHousehold]
      )
      expect(message).toMatch(/row-level security/)
    })
    const { rows } = await db.query<{ min_quantity: string }>('select min_quantity from pantry.staples where id = $1', [id])
    expect(Number(rows[0]!.min_quantity)).toBe(6)
  })
})
