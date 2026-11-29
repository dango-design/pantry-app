import { describe, expect, it } from 'vitest'
import type { FoodItem, MealPlanEntry, Recipe, ShoppingListItem, Staple } from '@pantry/core'
import type { AllergyProfile, SavedProduct, ScanEntry } from '@pantry/core/allergy/types'
import * as m from './mappers'
import type { RowContext } from './mappers'

const HOUSEHOLD = '0b0b0b0b-0000-4000-8000-000000000001'
const USER = '0b0b0b0b-0000-4000-8000-000000000002'
const LIST = '0b0b0b0b-0000-4000-8000-000000000003'
const ctx: RowContext = { householdId: HOUSEHOLD, userId: USER, shoppingListId: LIST }
const uuid = (n: number) => `0c0c0c0c-0000-4000-8000-${String(n).padStart(12, '0')}`
const T1 = '2026-11-20T08:15:30.123Z'
const T2 = '2026-11-21T09:00:00.000Z'

// Every optional field set, so the round trip covers every column
const fullFoodItem: FoodItem = {
  id: uuid(1), householdId: HOUSEHOLD, name: 'Milk', category: 'dairy', subcategory: 'whole',
  quantity: 0.5, quantityUnit: 'gal', originalQuantity: 1, storageLocation: 'refrigerator',
  purchaseDate: '2026-11-18', expirationDate: '2026-11-30', expirationSource: 'scanned', freshnessScore: 64,
  barcode: '012345678905', gtin: '00012345678905', brand: 'Acme', productId: 'off:012345678905',
  imageUrl: 'https://example.com/milk.png', notes: 'top shelf', tags: ['organic'],
  addedBy: USER, addedVia: 'barcode', status: 'consumed', consumedAt: T2,
  role: 'breakfast', roleSource: 'manual', servings: 3.5, touchedAt: T2,
  createdAt: T1, updatedAt: T2,
}

const fullShoppingItem: ShoppingListItem = {
  id: uuid(2), shoppingListId: LIST, name: 'Eggs', category: 'dairy', quantity: 12, quantityUnit: 'count',
  notes: 'large', source: 'low_stock', sourceItemId: uuid(1), isChecked: true, checkedBy: USER, checkedAt: T2,
  priority: 'high', store: 'Market', aisle: '4', createdAt: T1, updatedAt: T2,
}

const fullRecipe: Recipe = {
  id: uuid(3), householdId: HOUSEHOLD, name: 'Tacos', description: 'Quick',
  ingredients: [{ name: 'Beef', quantity: 1, unit: 'lb', preparation: 'browned', isOptional: false, substitutes: ['Turkey'] }],
  instructions: ['Brown', 'Fill'], prepTimeMinutes: 5, cookTimeMinutes: 15, servings: 4, difficulty: 'easy',
  cuisine: 'Mexican', tags: ['dinner'], dietaryInfo: ['gluten_free'], imageUrl: 'https://example.com/t.png',
  sourceUrl: 'https://example.com/tacos', isFavorite: true, timesCooked: 2, lastCookedAt: T2, rating: 5,
  notes: 'spicy', source: 'imported', createdBy: USER, createdAt: T1, updatedAt: T2,
}

const fullStaple: Staple = {
  id: uuid(4), name: 'Coffee', category: 'beverages', unit: 'oz', minQuantity: 8, buyQuantity: 24, dailyUse: 1.2,
  autoAdd: false, countedAt: T1, skippedAt: T2, role: 'drink', createdAt: T1, updatedAt: T2,
}

const fullEntry: MealPlanEntry = {
  id: uuid(5), date: '2026-12-01', slot: 'dinner', recipeId: uuid(3), servings: 3, status: 'cooked', createdAt: T1, updatedAt: T2,
}

const fullProfile: AllergyProfile = {
  id: uuid(6), householdId: HOUSEHOLD, name: 'Sam', color: '#3E7CB1',
  allergens: [{ allergenId: 'peanut', severity: 'severe', avoidMayContain: true }],
  customAvoids: [{ term: 'mustard', severity: 'mild' }],
  createdAt: T1, updatedAt: T2,
}

const fullSaved: SavedProduct = { id: uuid(7), gtin: '00012345678905', list: 'avoid', name: 'Bar', brand: 'Acme', createdAt: T1 }
const fullScan: ScanEntry = { id: uuid(8), gtin: '00012345678905', overall: 'red', name: 'Bar', brand: 'Acme', scannedAt: T2 }

// What the database does to a row: missing columns get their defaults, and
// timestamps come back in Postgres's format
function throughDatabase<T extends Record<string, unknown>>(row: T): T & { created_at: string; updated_at: string } {
  const pg = (value: unknown) => (typeof value === 'string' && /T\d\d:/.test(value) ? value.replace('Z', '+00:00') : value)
  const out = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, pg(v)])) as T
  return { created_at: '2026-11-20T08:15:30.123+00:00', updated_at: '2026-11-21T09:00:00+00:00', ...out }
}

describe('mappers round trip every field', () => {
  it('food_items', () => {
    expect(m.foodItemFromRow(throughDatabase(m.foodItemToRow(fullFoodItem, ctx)) as never)).toEqual(fullFoodItem)
  })

  it('food_items with only the required fields', () => {
    const minimal: FoodItem = {
      id: uuid(9), householdId: HOUSEHOLD, name: 'Salt', category: 'pantry', quantity: 1, quantityUnit: 'unit',
      originalQuantity: 1, storageLocation: 'spice_rack', purchaseDate: '2026-01-01', expirationDate: '2030-01-01',
      expirationSource: 'calculated', freshnessScore: 100, tags: [], addedBy: USER, addedVia: 'manual', status: 'active',
      createdAt: T1, updatedAt: T2,
    }
    const back = m.foodItemFromRow(throughDatabase(m.foodItemToRow(minimal, ctx)) as never)
    expect(back).toEqual(minimal)
    // Not set stays not set, rather than becoming null
    expect('gtin' in back && back.gtin !== undefined).toBe(false)
  })

  it('shopping_list_items', () => {
    expect(m.shoppingItemFromRow(throughDatabase(m.shoppingItemToRow(fullShoppingItem, ctx)) as never)).toEqual(fullShoppingItem)
  })

  it('recipes', () => {
    expect(m.recipeFromRow(throughDatabase(m.recipeToRow(fullRecipe, ctx)) as never)).toEqual(fullRecipe)
  })

  it('staples', () => {
    expect(m.stapleFromRow(throughDatabase(m.stapleToRow(fullStaple, ctx)) as never)).toEqual(fullStaple)
  })

  it('meal_plan_entries', () => {
    expect(m.mealPlanEntryFromRow(throughDatabase(m.mealPlanEntryToRow(fullEntry, ctx)) as never)).toEqual(fullEntry)
  })

  it('allergy_profiles, with and without custom avoids', () => {
    expect(m.allergyProfileFromRow(throughDatabase(m.allergyProfileToRow(fullProfile, ctx)) as never)).toEqual(fullProfile)
    const none = { ...fullProfile, customAvoids: undefined }
    expect(m.allergyProfileFromRow(throughDatabase(m.allergyProfileToRow(none, ctx)) as never)).toEqual(none)
  })

  it('allergy_saved_products', () => {
    expect(m.savedProductFromRow(throughDatabase(m.savedProductToRow(fullSaved, ctx)) as never)).toEqual(fullSaved)
  })

  it('allergy_scans', () => {
    const row = { ...throughDatabase(m.scanToRow(fullScan, ctx)) }
    expect(m.scanFromRow(row as never)).toEqual(fullScan)
  })
})

describe('mappers fill in what the session decides', () => {
  it('replaces demo placeholders with the household, list and user', () => {
    const demoItem = { ...fullFoodItem, householdId: 'demo-household-id', addedBy: 'demo-user-id' }
    expect(m.foodItemToRow(demoItem, ctx)).toMatchObject({ household_id: HOUSEHOLD, added_by: USER })

    const demoList = { ...fullShoppingItem, shoppingListId: 'demo-list', sourceItemId: 'demo-item-3', checkedBy: 'demo-user-id' }
    expect(m.shoppingItemToRow(demoList, ctx)).toMatchObject({ shopping_list_id: LIST, source_item_id: null, checked_by: null })

    expect(m.recipeToRow({ ...fullRecipe, householdId: undefined, createdBy: 'demo-user-id' }, ctx)).toMatchObject({
      household_id: HOUSEHOLD,
      created_by: USER,
    })
  })

  it('keeps another member as the person who added an item', () => {
    const other = '0b0b0b0b-0000-4000-8000-0000000000ff'
    expect(m.foodItemToRow({ ...fullFoodItem, addedBy: other }, ctx).added_by).toBe(other)
  })

  it('rounds values for integer columns', () => {
    expect(m.recipeToRow({ ...fullRecipe, prepTimeMinutes: 4.6, servings: 2.4 }, ctx)).toMatchObject({ prep_time_minutes: 5, servings: 2 })
  })

  it('reads numeric columns that arrive as strings', () => {
    const row = throughDatabase({ ...m.stapleToRow(fullStaple, ctx), min_quantity: '8', daily_use: '1.2' })
    expect(m.stapleFromRow(row as never)).toMatchObject({ minQuantity: 8, dailyUse: 1.2 })
  })
})
