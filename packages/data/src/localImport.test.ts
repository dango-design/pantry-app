import { afterEach, describe, expect, it } from 'vitest'
import type { FoodItem, MealPlanEntry, Recipe, ShoppingListItem, Staple } from '@pantry/core'
import type { AllergyProfile, SavedProduct, ScanEntry } from '@pantry/core/allergy/types'
import { buildLocalImport, dismissLocalImport, importLocalData, isUntouchedSeed, LEGACY_SNAPSHOT_KEY, useLocalImportStore, type LegacySnapshot } from './localImport'
import { enterCloudMode, enterDemoMode } from './session'
import { usePantryStore } from './store/pantryStore'
import { configureForTest, memoryStorage } from './testing.testutil'
import { FakeSupabase } from './sync/fakeClient.testutil'
import { isUuid } from './ids'

const USER = '0b0b0b0b-0000-4000-8000-000000000002'
const HOUSEHOLD = '0b0b0b0b-0000-4000-8000-000000000001'
const LIST = '0b0b0b0b-0000-4000-8000-000000000003'
const NOW = '2026-11-20T10:00:00.000Z'

const item = (id: string, name: string): FoodItem => ({
  id, householdId: 'demo-household-id', name, category: 'pantry', quantity: 1, quantityUnit: 'count', originalQuantity: 1,
  storageLocation: 'pantry', purchaseDate: '2026-11-20', expirationDate: '2027-11-20', expirationSource: 'calculated',
  freshnessScore: 100, tags: [], addedBy: 'demo-user-id', addedVia: 'manual', status: 'active', createdAt: NOW, updatedAt: NOW,
})
const recipe = (id: string): Recipe => ({
  id, householdId: 'demo-household-id', name: 'Tacos', ingredients: [], instructions: [], tags: [], dietaryInfo: [],
  isFavorite: false, timesCooked: 0, source: 'user', createdBy: 'demo-user-id', createdAt: NOW, updatedAt: NOW,
})
const entry = (id: string, recipeId: string): MealPlanEntry => ({
  id, date: '2026-11-21', slot: 'dinner', recipeId, servings: 2, status: 'planned', createdAt: NOW, updatedAt: NOW,
})
const listItem = (id: string, sourceItemId?: string): ShoppingListItem => ({
  id, shoppingListId: 'demo-list', name: 'Beans', source: 'low_stock', sourceItemId, isChecked: false, priority: 'normal', createdAt: NOW, updatedAt: NOW,
})
const staple = (id: string): Staple => ({
  id, name: 'Beans', category: 'pantry', unit: 'count', minQuantity: 1, buyQuantity: 2, autoAdd: true, countedAt: NOW, createdAt: NOW, updatedAt: NOW,
})
const profile: AllergyProfile = { id: 'person-1732000000000-abc123', householdId: 'demo-household-id', name: 'Sam', color: '#000', allergens: [], createdAt: NOW, updatedAt: NOW }
const saved: SavedProduct = { id: 'saved-1732000000000-abc123', gtin: '00012345678905', list: 'safe', name: 'Bar', brand: null, createdAt: NOW }
const scan: ScanEntry = { id: 'scan-1732000000000-abc123', gtin: '00012345678905', overall: 'green', name: 'Bar', brand: null, scannedAt: NOW }

// Ids the old store made: a prefix, a time and a random part
const legacy: LegacySnapshot = {
  savedAt: NOW,
  pantry: {
    inventory: [item('demo-item-1732000000000-aaaaaa', 'Beans'), item('demo-item-1732000000001-bbbbbb', 'Rice')],
    recipes: [recipe('demo-recipe-1732000000002-cccccc')],
    mealPlan: [entry('meal-1732000000003-dddddd', 'demo-recipe-1732000000002-cccccc'), entry('meal-1732000000004-eeeeee', 'gone-recipe')],
    shoppingList: [listItem('shop-1732000000005-ffffff', 'demo-item-1732000000000-aaaaaa'), listItem('shop-1732000000006-gggggg')],
    staples: [staple('staple-1732000000007-hhhhhh')],
  },
  allergy: { profiles: [profile], saved: [saved], scans: [scan] },
}

describe('buildLocalImport', () => {
  it('gives every row a new uuid and points references at the new ids', () => {
    const built = buildLocalImport(legacy, { householdId: HOUSEHOLD, userId: USER })
    const all = [
      ...built.pantry.inventory, ...built.pantry.recipes, ...built.pantry.mealPlan, ...built.pantry.shoppingList,
      ...built.pantry.staples, ...built.allergy.profiles, ...built.allergy.saved, ...built.allergy.scans,
    ]
    expect(all.every((row) => isUuid(row.id))).toBe(true)
    expect(new Set(all.map((row) => row.id)).size).toBe(all.length)

    const [beans] = built.pantry.inventory
    const [tacos] = built.pantry.recipes
    // The plan entry follows its recipe; the one whose recipe is gone is left out
    expect(built.pantry.mealPlan).toHaveLength(1)
    expect(built.pantry.mealPlan[0].recipeId).toBe(tacos.id)
    // The list item follows the pantry row it came from
    expect(built.pantry.shoppingList[0].sourceItemId).toBe(beans.id)
    expect(built.pantry.shoppingList[1].sourceItemId).toBeUndefined()
    // Demo placeholders become the household and the person
    expect(beans).toMatchObject({ householdId: HOUSEHOLD, addedBy: USER, name: 'Beans' })
    expect(tacos).toMatchObject({ householdId: HOUSEHOLD, createdBy: USER })
    expect(built.allergy.profiles[0].householdId).toBe(HOUSEHOLD)
    expect(built.counts).toEqual({
      inventory: 2, shoppingList: 2, recipes: 1, mealPlan: 1, staples: 1, allergyProfiles: 1, savedProducts: 1, scans: 1,
    })
  })

  it('tells the demo seed from a person’s own data', () => {
    expect(isUntouchedSeed({ inventory: [item('demo-item-1', 'Eggs')], recipes: [recipe('demo-recipe-3')], shoppingList: [listItem('shop-2')] })).toBe(true)
    expect(isUntouchedSeed(legacy.pantry)).toBe(false)
  })
})

describe('importing on first sign-in', () => {
  afterEach(async () => {
    await enterDemoMode()
  })

  function legacyStorage(state: object) {
    const storage = memoryStorage()
    storage.saved.set('pantry-demo-store', JSON.stringify({ state, version: 5 }))
    storage.saved.set('pantry-allergy-store', JSON.stringify({ state: legacy.allergy, version: 1 }))
    return storage
  }

  async function signIn(db: FakeSupabase) {
    db.seed('shopping_lists', [{ id: LIST, household_id: HOUSEHOLD, is_default: true, created_at: NOW }])
    await enterCloudMode(USER, HOUSEHOLD)
    for (let i = 0; i < 6; i++) await new Promise((resolve) => setTimeout(resolve, 0))
  }

  it('offers the data, copies it into the household and keeps the old copy', async () => {
    const storage = legacyStorage({ isDemoMode: false, ...legacy.pantry })
    const db = new FakeSupabase()
    await configureForTest({ storage, supabaseClient: db })
    expect(storage.saved.has(LEGACY_SNAPSHOT_KEY)).toBe(true)

    await signIn(db)
    expect(useLocalImportStore.getState()).toMatchObject({ available: true, counts: { inventory: 2, recipes: 1, mealPlan: 2 } })

    const counts = await importLocalData()
    expect(counts.mealPlan).toBe(1)
    for (let i = 0; i < 6; i++) await new Promise((resolve) => setTimeout(resolve, 0))

    expect(db.rows('food_items').map((r) => r.name).sort()).toEqual(['Beans', 'Rice'])
    const [recipeRow] = db.rows('recipes')
    expect(db.rows('meal_plan_entries')[0].recipe_id).toBe(recipeRow.id)
    expect(db.rows('allergy_profiles')).toHaveLength(1)
    expect(usePantryStore.getState().inventory).toHaveLength(2)
    expect(useLocalImportStore.getState().available).toBe(false)
    // Never deleted
    expect(storage.saved.get('pantry-demo-store')).toContain('demo-item-1732000000000-aaaaaa')
    expect(storage.saved.has(LEGACY_SNAPSHOT_KEY)).toBe(true)
  })

  it('does not offer it when the household already has rows', async () => {
    const storage = legacyStorage({ isDemoMode: false, ...legacy.pantry })
    const db = new FakeSupabase()
    db.seed('recipes', [{ id: '0c0c0c0c-0000-4000-8000-000000000001', household_id: HOUSEHOLD, name: 'Soup', created_at: NOW, updated_at: NOW, ingredients: [], instructions: [], tags: [], dietary_info: [], is_favorite: false, times_cooked: 0, source: 'user' }])
    await configureForTest({ storage, supabaseClient: db })
    await signIn(db)
    expect(useLocalImportStore.getState().available).toBe(false)
  })

  it('does not offer demo data, and stops offering after it is dismissed', async () => {
    const demoStorage = legacyStorage({ isDemoMode: true, ...legacy.pantry })
    await configureForTest({ storage: demoStorage, supabaseClient: new FakeSupabase() })
    expect(demoStorage.saved.has(LEGACY_SNAPSHOT_KEY)).toBe(false)

    const storage = legacyStorage({ isDemoMode: false, ...legacy.pantry })
    const db = new FakeSupabase()
    await configureForTest({ storage, supabaseClient: db })
    await signIn(db)
    expect(useLocalImportStore.getState().available).toBe(true)
    await dismissLocalImport()
    expect(useLocalImportStore.getState().available).toBe(false)

    await enterDemoMode()
    await signIn(db)
    expect(useLocalImportStore.getState().available).toBe(false)
  })
})
