import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoodItem, Staple } from '@pantry/core'
import { enterCloudMode, enterDemoMode, getSyncEngine } from '../session'
import { getSyncStatus } from './status'
import { usePantryStore } from '../store/pantryStore'
import { useAllergyStore } from '../store/allergyStore'
import { configureForTest, memoryStorage } from '../testing.testutil'
import { FakeSupabase } from './fakeClient.testutil'
import { foodItemToRow, stapleToRow, type RowContext } from './mappers'
import { outboxKey } from './engine'

const USER = '0b0b0b0b-0000-4000-8000-000000000002'
const HOUSEHOLD = '0b0b0b0b-0000-4000-8000-000000000001'
const LIST = '0b0b0b0b-0000-4000-8000-000000000003'
const ctx: RowContext = { householdId: HOUSEHOLD, userId: USER, shoppingListId: LIST }
const uuid = (n: number) => `0c0c0c0c-0000-4000-8000-${String(n).padStart(12, '0')}`
const NOW = '2026-11-28T10:00:00.000Z'

function food(n: number, overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: uuid(n), householdId: HOUSEHOLD, name: `Item ${n}`, category: 'pantry', quantity: 1, quantityUnit: 'count',
    originalQuantity: 1, storageLocation: 'pantry', purchaseDate: '2026-11-28', expirationDate: '2027-11-28',
    expirationSource: 'calculated', freshnessScore: 100, tags: [], addedBy: USER, addedVia: 'manual', status: 'active',
    role: 'snack', roleSource: 'guessed', createdAt: NOW, updatedAt: NOW, ...overrides,
  }
}

function newItem(name: string): Omit<FoodItem, 'id' | 'createdAt' | 'updatedAt'> {
  const rest: Partial<FoodItem> = { ...food(0, { name }) }
  delete rest.id
  delete rest.createdAt
  delete rest.updatedAt
  return rest as Omit<FoodItem, 'id' | 'createdAt' | 'updatedAt'>
}

const staple = (n: number): Staple => ({
  id: uuid(n), name: `Staple ${n}`, category: 'pantry', unit: 'count', minQuantity: 1, buyQuantity: 2,
  autoAdd: false, countedAt: NOW, createdAt: NOW, updatedAt: NOW,
})

/** Waits for timers and promises the engine started */
async function settle(rounds = 5) {
  for (let i = 0; i < rounds; i++) await new Promise((resolve) => setTimeout(resolve, 0))
}

let db: FakeSupabase
let storage: ReturnType<typeof memoryStorage>

beforeEach(async () => {
  db = new FakeSupabase()
  db.seed('households', [{ id: HOUSEHOLD, size: 3 }])
  db.seed('shopping_lists', [{ id: LIST, household_id: HOUSEHOLD, is_default: true, created_at: NOW }])
  storage = memoryStorage()
  await configureForTest({ storage, supabaseClient: db })
})

afterEach(async () => {
  await enterDemoMode()
  vi.restoreAllMocks()
})

async function signIn() {
  await enterCloudMode(USER, HOUSEHOLD)
  await settle()
}

describe('hydrate', () => {
  it('replaces the store’s collections with the household’s rows', async () => {
    db.seed('food_items', [foodItemToRow(food(1), ctx), foodItemToRow(food(2, { name: 'Rice' }), ctx)])
    db.seed('staples', [stapleToRow(staple(3), ctx)])
    // This device's cached copy has a row the server no longer has
    storage.saved.set(`pantry-cloud:${USER}`, JSON.stringify({ state: { isDemoMode: false, inventory: [food(99)], shoppingList: [], recipes: [], mealPlan: [], staples: [] }, version: 5 }))

    await signIn()

    expect(usePantryStore.getState().inventory.map((i) => i.name)).toEqual(['Item 1', 'Rice'])
    expect(usePantryStore.getState().staples.map((s) => s.id)).toEqual([uuid(3)])
    expect(usePantryStore.getState().householdSize).toBe(3)
    expect(usePantryStore.getState().isDemoMode).toBe(false)
    // Loading is not a change, so nothing is written back
    expect(db.writes).toEqual([])
  })

  it('keeps local rows that have a change waiting, and drops rows waiting to be deleted', async () => {
    db.seed('food_items', [foodItemToRow(food(1), ctx), foodItemToRow(food(2), ctx)])
    db.offline = true
    storage.saved.set(`pantry-cloud:${USER}`, JSON.stringify({
      state: { isDemoMode: false, inventory: [food(1, { quantity: 9 }), food(5)], shoppingList: [], recipes: [], mealPlan: [], staples: [] },
      version: 5,
    }))
    storage.saved.set(outboxKey(USER, HOUSEHOLD), JSON.stringify([
      { key: `food_items:${uuid(1)}`, table: 'food_items', id: uuid(1), op: 'update', item: food(1, { quantity: 9 }), version: 1 },
      { key: `food_items:${uuid(2)}`, table: 'food_items', id: uuid(2), op: 'delete', version: 1 },
      { key: `food_items:${uuid(5)}`, table: 'food_items', id: uuid(5), op: 'insert', item: food(5), version: 1 },
    ]))

    await signIn()
    // Offline: the cached copy shows, and the outbox waits
    expect(getSyncStatus().status).toBe('offline')
    expect(usePantryStore.getState().inventory.map((i) => i.id)).toEqual([uuid(1), uuid(5)])

    // Back online, before the outbox is sent: hydrate keeps the local versions
    db.offline = false
    const engine = getSyncEngine()!
    const flush = vi.spyOn(engine, 'flush').mockResolvedValue()
    await engine.hydrate()
    expect(usePantryStore.getState().inventory.map((i) => [i.id, i.quantity])).toEqual([[uuid(1), 9], [uuid(5), 1]])
    flush.mockRestore()

    await engine.flush()
    expect(db.rows('food_items').map((r) => [r.id, r.quantity])).toEqual([[uuid(1), 9], [uuid(5), 1]])
  })

  it('keeps local data for tables the database does not have yet, and reports it once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    db.missingTables.add('staples')
    storage.saved.set(`pantry-cloud:${USER}`, JSON.stringify({
      state: { isDemoMode: false, inventory: [], shoppingList: [], recipes: [], mealPlan: [], staples: [staple(3)] }, version: 5,
    }))

    await signIn()
    expect(usePantryStore.getState().staples.map((s) => s.id)).toEqual([uuid(3)])

    usePantryStore.getState().updateStaple(uuid(3), { minQuantity: 4 })
    usePantryStore.getState().updateStaple(uuid(3), { minQuantity: 5 })
    await settle()

    const status = getSyncStatus()
    expect(status.status).toBe('error')
    expect(status.missingTables).toContain('staples')
    expect(status.pending).toBe(1)
    expect(warn.mock.calls.filter(([message]) => String(message).includes('pantry.staples'))).toHaveLength(1)
    // No subscription for a table that is not there
    expect(db.channels.some((c) => c.name.includes('staples'))).toBe(false)
  })
})

describe('write-through', () => {
  it('sends adds, changes and removals made with the store’s actions', async () => {
    await signIn()
    const store = usePantryStore.getState()
    const added = store.addItem(newItem('Beans'))
    await settle()
    expect(db.writes.map((w) => [w.op, w.id])).toEqual([['insert', added.id]])
    expect(db.rows('food_items')[0]).toMatchObject({ name: 'Beans', household_id: HOUSEHOLD, added_by: USER })

    usePantryStore.getState().consumeItem(added.id, 1)
    await settle()
    expect(db.writes.at(-1)).toMatchObject({ op: 'update', id: added.id })
    expect(db.rows('food_items')[0]).toMatchObject({ quantity: 0, status: 'consumed' })

    usePantryStore.getState().deleteItem(added.id)
    await settle()
    expect(db.writes.at(-1)).toMatchObject({ op: 'delete', id: added.id })
    expect(db.rows('food_items')).toEqual([])
    expect(getSyncStatus()).toMatchObject({ status: 'idle', pending: 0 })
  })

  it('writes shopping items to the household’s default list and allergy data to its tables', async () => {
    await signIn()
    usePantryStore.getState().addShoppingItem({ shoppingListId: 'demo-list', name: 'Milk', source: 'manual', isChecked: false, priority: 'normal' })
    useAllergyStore.getState().addProfile({ name: 'Sam', color: '#3E7CB1', allergens: [] })
    await settle()
    expect(db.rows('shopping_list_items')[0]).toMatchObject({ name: 'Milk', shopping_list_id: LIST })
    expect(db.rows('allergy_profiles')[0]).toMatchObject({ name: 'Sam', household_id: HOUSEHOLD })
  })

  it('writes a recipe before the plan entry that uses it, and the delete of both', async () => {
    await signIn()
    const recipe = usePantryStore.getState().addRecipe({
      name: 'Toast', ingredients: [], instructions: [], tags: [], dietaryInfo: [], isFavorite: false, timesCooked: 0, source: 'user',
    })
    usePantryStore.getState().addMealPlanEntry({ date: '2026-12-01', slot: 'dinner', recipeId: recipe.id, servings: 2, status: 'planned' })
    await settle()
    expect(db.writes.map((w) => `${w.op} ${w.table}`)).toEqual(['insert recipes', 'insert meal_plan_entries'])

    usePantryStore.getState().deleteRecipe(recipe.id)
    await settle()
    expect(db.writes.slice(2).map((w) => `${w.op} ${w.table}`)).toEqual(['delete recipes', 'delete meal_plan_entries'])
    expect(db.rows('meal_plan_entries')).toEqual([])
  })

  it('does not send anything in demo mode', async () => {
    usePantryStore.getState().addItem(newItem('Beans'))
    await settle()
    expect(db.writes).toEqual([])
  })
})

describe('realtime', () => {
  it('applies changes from another device without sending them back', async () => {
    await signIn()
    db.emit('food_items', 'INSERT', { ...foodItemToRow(food(7, { name: 'Pears' }), ctx), created_at: '2026-11-28T10:00:00+00:00' })
    expect(usePantryStore.getState().inventory.map((i) => i.name)).toEqual(['Pears'])

    db.emit('food_items', 'UPDATE', { ...foodItemToRow(food(7, { name: 'Pears', quantity: 4 }), ctx) })
    expect(usePantryStore.getState().inventory[0].quantity).toBe(4)

    db.emit('food_items', 'DELETE', { id: uuid(7) })
    expect(usePantryStore.getState().inventory).toEqual([])
    await settle()
    expect(db.writes).toEqual([])
  })

  it('ignores rows from another household or list', async () => {
    await signIn()
    db.emit('food_items', 'INSERT', foodItemToRow(food(7), { ...ctx, householdId: uuid(500) }))
    db.emit('shopping_list_items', 'INSERT', { id: uuid(8), shopping_list_id: uuid(501), name: 'x', source: 'manual', created_at: NOW, updated_at: NOW })
    expect(usePantryStore.getState().inventory).toEqual([])
    expect(usePantryStore.getState().shoppingList).toEqual([])
  })

  it('ignores a remote change to a row with a local change waiting (last write wins)', async () => {
    await signIn()
    db.offline = true
    const added = usePantryStore.getState().addItem(newItem('Beans'))
    await settle()
    db.emit('food_items', 'UPDATE', foodItemToRow({ ...added, name: 'Old name' } as FoodItem, ctx))
    expect(usePantryStore.getState().inventory[0].name).toBe('Beans')
  })

  it('keeps a field the server has no column for yet when a row comes back', async () => {
    db.missingColumns.set('food_items', new Set(['gtin']))
    await signIn()
    const added = usePantryStore.getState().addItem({ ...newItem('Bar'), gtin: '00012345678905' })
    await settle()
    const rowWithoutGtin: Record<string, unknown> = { ...foodItemToRow({ ...added, quantity: 0.5 }, ctx) }
    delete rowWithoutGtin.gtin
    db.emit('food_items', 'UPDATE', rowWithoutGtin)
    expect(usePantryStore.getState().inventory[0]).toMatchObject({ quantity: 0.5, gtin: '00012345678905' })
  })
})

describe('mode switching', () => {
  it('keeps demo data and cloud data apart', async () => {
    usePantryStore.getState().enableDemoMode()
    const demoCount = usePantryStore.getState().inventory.length
    expect(demoCount).toBeGreaterThan(10)

    db.seed('food_items', [foodItemToRow(food(1), ctx)])
    await signIn()
    expect(usePantryStore.getState().inventory.map((i) => i.id)).toEqual([uuid(1)])
    expect(storage.saved.get('pantry-demo-store')).toContain('demo-item-1')

    await enterDemoMode()
    expect(usePantryStore.getState().inventory).toHaveLength(demoCount)
    expect(db.writes).toEqual([])
  })
})
