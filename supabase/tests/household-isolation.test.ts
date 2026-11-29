import { beforeAll, describe, expect, it } from 'vitest'
import {
  addFoodItem,
  adminClient,
  anonClient,
  createUser,
  expectDenied,
  type TestUser,
} from './helpers'

// Anyone with an account in any app on the shared Supabase project can call
// the pantry API (supabase/README.md, rule 4). Row-level security is the only
// thing keeping one household's data from another. Here `alice` and `bob` are
// in different households, and bob tries to reach alice's rows.

let alice: TestUser
let bob: TestUser
let aliceItem: { id: string }
let aliceListId: string
let aliceListItemId: string
let aliceRecipeId: string
let builtinRecipeId: string

beforeAll(async () => {
  ;[alice, bob] = await Promise.all([createUser({ displayName: 'Alice' }), createUser({ displayName: 'Bob' })])
  aliceItem = await addFoodItem(alice, 'Alice milk')

  const { data: list } = await alice.client.from('shopping_lists').select('id').eq('household_id', alice.householdId).single()
  aliceListId = list!.id
  const listItem = await alice.client
    .from('shopping_list_items')
    .insert({ shopping_list_id: aliceListId, name: 'Eggs', source: 'manual' })
    .select()
    .single()
  if (listItem.error) throw listItem.error
  aliceListItemId = listItem.data.id

  const recipe = await alice.client.from('recipes').insert({ household_id: alice.householdId, name: 'Alice soup' }).select().single()
  if (recipe.error) throw recipe.error
  aliceRecipeId = recipe.data.id

  const log = await alice.client.from('food_usage_log').insert({
    food_item_id: aliceItem.id,
    household_id: alice.householdId,
    user_id: alice.id,
    action: 'partial_use',
    quantity_changed: 0.5,
    quantity_remaining: 0.5,
  })
  if (log.error) throw log.error

  // Built-in recipes have no household. Only server code (the secret key) adds them.
  const builtin = await adminClient().from('recipes').insert({ name: 'Built-in toast', source: 'builtin' }).select().single()
  if (builtin.error) throw builtin.error
  builtinRecipeId = builtin.data.id
})

describe("another household's rows are invisible", () => {
  it.each([
    ['households', 'id', () => alice.householdId],
    ['household_members', 'household_id', () => alice.householdId],
    ['user_profiles', 'id', () => alice.id],
    ['food_items', 'household_id', () => alice.householdId],
    ['shopping_lists', 'household_id', () => alice.householdId],
    ['shopping_list_items', 'shopping_list_id', () => aliceListId],
    ['recipes', 'household_id', () => alice.householdId],
    ['food_usage_log', 'household_id', () => alice.householdId],
  ])('%s', async (table, column, value) => {
    // Alice can see her own row, so the query itself is right
    const own = await alice.client.from(table).select('*').eq(column, value())
    expect(own.error).toBeNull()
    expect(own.data!.length).toBeGreaterThan(0)

    const other = await bob.client.from(table).select('*').eq(column, value())
    expect(other.error).toBeNull()
    expect(other.data).toEqual([])
  })
})

describe("another household's rows cannot be changed", () => {
  it('food items: no insert, update or delete', async () => {
    expectDenied(
      await bob.client.from('food_items').insert({
        household_id: alice.householdId,
        name: 'Planted',
        category: 'dairy',
        quantity: 1,
        quantity_unit: 'count',
        original_quantity: 1,
        storage_location: 'refrigerator',
        expiration_date: '2099-01-01',
        expiration_source: 'manual',
        added_by: bob.id,
        added_via: 'manual',
      }),
    )

    const updated = await bob.client.from('food_items').update({ name: 'Changed' }).eq('id', aliceItem.id).select()
    expect(updated.data).toEqual([])
    const deleted = await bob.client.from('food_items').delete().eq('id', aliceItem.id).select()
    expect(deleted.data).toEqual([])

    const { data } = await alice.client.from('food_items').select('name').eq('id', aliceItem.id).single()
    expect(data?.name).toBe('Alice milk')
  })

  it('food items: a member cannot move their item into another household', async () => {
    const item = await addFoodItem(bob, 'Bob bread')
    expectDenied(await bob.client.from('food_items').update({ household_id: alice.householdId }).eq('id', item.id))
  })

  it('food items: a member cannot add an item in someone else\'s name', async () => {
    expectDenied(
      await alice.client.from('food_items').insert({
        household_id: alice.householdId,
        name: 'Forged',
        category: 'dairy',
        quantity: 1,
        quantity_unit: 'count',
        original_quantity: 1,
        storage_location: 'refrigerator',
        expiration_date: '2099-01-01',
        expiration_source: 'manual',
        added_by: bob.id,
        added_via: 'manual',
      }),
    )
  })

  it('shopping lists and their items', async () => {
    expectDenied(await bob.client.from('shopping_list_items').insert({ shopping_list_id: aliceListId, name: 'Planted', source: 'manual' }))
    expectDenied(await bob.client.from('shopping_lists').insert({ household_id: alice.householdId, name: 'Planted' }))

    expect((await bob.client.from('shopping_list_items').update({ name: 'Changed' }).eq('id', aliceListItemId).select()).data).toEqual([])
    expect((await bob.client.from('shopping_list_items').delete().eq('id', aliceListItemId).select()).data).toEqual([])
    expect((await bob.client.from('shopping_lists').delete().eq('id', aliceListId).select()).data).toEqual([])

    const { data } = await alice.client.from('shopping_list_items').select('name').eq('id', aliceListItemId).single()
    expect(data?.name).toBe('Eggs')
  })

  it('recipes', async () => {
    expectDenied(await bob.client.from('recipes').insert({ household_id: alice.householdId, name: 'Planted' }))
    expect((await bob.client.from('recipes').update({ name: 'Changed' }).eq('id', aliceRecipeId).select()).data).toEqual([])
    expect((await bob.client.from('recipes').delete().eq('id', aliceRecipeId).select()).data).toEqual([])
  })

  it('the household itself', async () => {
    expect((await bob.client.from('households').update({ name: 'Taken' }).eq('id', alice.householdId).select()).data).toEqual([])
    expect((await bob.client.from('households').delete().eq('id', alice.householdId).select()).data).toEqual([])
    const { data } = await adminClient().from('households').select('name').eq('id', alice.householdId).single()
    expect(data?.name).toBe("Alice's Household")
  })

  it('profiles: only your own', async () => {
    expect((await bob.client.from('user_profiles').update({ display_name: 'Taken' }).eq('id', alice.id).select()).data).toEqual([])
    expectDenied(await bob.client.from('user_profiles').insert({ id: alice.id, display_name: 'Duplicate' }))

    const own = await alice.client.from('user_profiles').update({ display_name: 'Alice B' }).eq('id', alice.id).select()
    expect(own.data).toHaveLength(1)
  })
})

describe('built-in recipes', () => {
  it('every signed-in user can read them', async () => {
    for (const user of [alice, bob]) {
      const { data } = await user.client.from('recipes').select('name').eq('id', builtinRecipeId)
      expect(data).toEqual([{ name: 'Built-in toast' }])
    }
  })

  it('users cannot change, delete or add them', async () => {
    expect((await bob.client.from('recipes').update({ name: 'Changed' }).eq('id', builtinRecipeId).select()).data).toEqual([])
    expect((await bob.client.from('recipes').delete().eq('id', builtinRecipeId).select()).data).toEqual([])
    expectDenied(await bob.client.from('recipes').insert({ name: 'My built-in', source: 'builtin' }))
  })
})

describe('the usage log', () => {
  it('rows cannot be changed or deleted, even by the household', async () => {
    expectDenied(await alice.client.from('food_usage_log').update({ notes: 'edited' }).eq('household_id', alice.householdId))
    expectDenied(await alice.client.from('food_usage_log').delete().eq('household_id', alice.householdId))
  })

  it('a row cannot be added in someone else\'s name', async () => {
    expectDenied(
      await alice.client.from('food_usage_log').insert({
        food_item_id: aliceItem.id,
        household_id: alice.householdId,
        user_id: bob.id,
        action: 'consumed',
        quantity_changed: 1,
        quantity_remaining: 0,
      }),
    )
  })
})

describe('without signing in', () => {
  // The sync tables (staples onward) have their own cross-household tests in rls.test.ts
  it.each([
    'households',
    'household_members',
    'user_profiles',
    'food_items',
    'shopping_lists',
    'shopping_list_items',
    'recipes',
    'food_usage_log',
    'staples',
    'meal_plan_entries',
    'allergy_profiles',
    'allergy_saved_products',
    'allergy_scans',
  ])(
    '%s cannot be read',
    async (table) => {
      expectDenied(await anonClient().from(table).select('*'))
    },
  )
})

describe('pantry_private', () => {
  it('is not reachable over the API', async () => {
    const result = await alice.client.schema('pantry_private').rpc('is_household_member', { p_household_id: alice.householdId })
    expect(result.error?.code).toBe('PGRST106')
  })
})

describe('check constraints', () => {
  it('reject values the app never writes', async () => {
    const item = await addFoodItem(alice, 'Constraint test')
    for (const change of [{ role: 'dessert' }, { role_source: 'ai' }, { servings: -1 }, { status: 'gone' }]) {
      const { error } = await alice.client.from('food_items').update(change).eq('id', item.id)
      expect(error?.code, JSON.stringify(change)).toBe('23514')
    }
    for (const size of [0, 21]) {
      const { error } = await alice.client.from('households').update({ size }).eq('id', alice.householdId)
      expect(error?.code, `size ${size}`).toBe('23514')
    }
    const { error } = await alice.client.from('households').update({ size: 4 }).eq('id', alice.householdId)
    expect(error).toBeNull()
  })
})
