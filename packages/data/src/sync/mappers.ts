// One mapper pair per synced table: database row (snake_case, null for
// "not set") to domain object (camelCase, field left out for "not set"), and
// back. Every field of the domain types has a column, so a domain object
// survives the round trip.
//
// Writing a row also fills in what the household decides rather than the
// row: household_id, the default shopping list, and the person's own id where
// a field must hold a user id. Older code paths pass demo placeholders there
// ('demo-household-id', 'demo-user-id'), and Postgres would refuse them.

import type {
  FoodItem,
  MealPlanEntry,
  Recipe,
  RecipeIngredient,
  ShoppingListItem,
  Staple,
} from '@pantry/core'
import type { Database, Json, Tables } from '@pantry/core/database'
import type { AllergyProfile, SavedProduct, ScanEntry } from '@pantry/core/allergy/types'
import { isUuid } from '../ids'

type InsertRow<T extends keyof Database['pantry']['Tables']> = Database['pantry']['Tables'][T]['Insert']

/** What a row needs from the session when it is written */
export interface RowContext {
  householdId: string
  userId: string
  /** The household's default shopping list */
  shoppingListId: string
}

// --- small helpers ---------------------------------------------------------

/** null from the database becomes "not set" */
function opt<T>(value: T | null | undefined): T | undefined {
  return value === null || value === undefined ? undefined : value
}

/** "not set" becomes null for the database */
function nul<T>(value: T | undefined): T | null {
  return value === undefined ? null : value
}

/** Postgres returns "2026-11-28T10:00:00.123+00:00". The app writes toISOString() form. */
function ts(value: string): string {
  const time = Date.parse(value)
  return Number.isNaN(time) ? value : new Date(time).toISOString()
}

function optTs(value: string | null | undefined): string | undefined {
  return value === null || value === undefined ? undefined : ts(value)
}

/** numeric columns can come back as strings from some clients */
function num(value: number | string): number {
  return typeof value === 'number' ? value : Number(value)
}

function optNum(value: number | string | null | undefined): number | undefined {
  return value === null || value === undefined ? undefined : num(value)
}

/** An integer column. Rounds, so a stray fraction does not make the write fail. */
function int(value: number | undefined): number | null {
  return value === undefined ? null : Math.round(value)
}

/** A uuid column: the value if it is a uuid, otherwise the fallback */
function uuidOr<T extends string | null>(value: string | undefined, fallback: T): string | T {
  return isUuid(value) ? value : fallback
}

// --- food_items ------------------------------------------------------------

export function foodItemToRow(item: FoodItem, ctx: RowContext): InsertRow<'food_items'> {
  return {
    id: item.id,
    household_id: ctx.householdId,
    name: item.name,
    category: item.category,
    subcategory: nul(item.subcategory),
    quantity: item.quantity,
    quantity_unit: item.quantityUnit,
    original_quantity: item.originalQuantity,
    storage_location: item.storageLocation,
    purchase_date: item.purchaseDate,
    expiration_date: item.expirationDate,
    expiration_source: item.expirationSource,
    freshness_score: Math.round(item.freshnessScore),
    barcode: nul(item.barcode),
    gtin: nul(item.gtin),
    brand: nul(item.brand),
    product_id: nul(item.productId),
    image_url: nul(item.imageUrl),
    notes: nul(item.notes),
    tags: item.tags ?? [],
    added_by: uuidOr(item.addedBy, ctx.userId),
    added_via: item.addedVia,
    status: item.status,
    consumed_at: nul(item.consumedAt),
    role: nul(item.role),
    role_source: nul(item.roleSource),
    servings: nul(item.servings),
    touched_at: nul(item.touchedAt),
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  }
}

export function foodItemFromRow(row: Tables<'food_items'>): FoodItem {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    category: row.category as FoodItem['category'],
    subcategory: opt(row.subcategory),
    quantity: num(row.quantity),
    quantityUnit: row.quantity_unit as FoodItem['quantityUnit'],
    originalQuantity: num(row.original_quantity),
    storageLocation: row.storage_location,
    purchaseDate: row.purchase_date,
    expirationDate: row.expiration_date,
    expirationSource: row.expiration_source as FoodItem['expirationSource'],
    freshnessScore: num(row.freshness_score ?? 100),
    barcode: opt(row.barcode),
    gtin: opt(row.gtin),
    brand: opt(row.brand),
    productId: opt(row.product_id),
    imageUrl: opt(row.image_url),
    notes: opt(row.notes),
    tags: row.tags ?? [],
    addedBy: row.added_by,
    addedVia: row.added_via as FoodItem['addedVia'],
    status: row.status as FoodItem['status'],
    consumedAt: optTs(row.consumed_at),
    role: opt(row.role) as FoodItem['role'],
    roleSource: opt(row.role_source) as FoodItem['roleSource'],
    servings: optNum(row.servings),
    touchedAt: optTs(row.touched_at),
    createdAt: ts(row.created_at),
    updatedAt: ts(row.updated_at),
  }
}

// --- shopping_list_items ---------------------------------------------------

export function shoppingItemToRow(item: ShoppingListItem, ctx: RowContext): InsertRow<'shopping_list_items'> {
  return {
    id: item.id,
    shopping_list_id: ctx.shoppingListId,
    name: item.name,
    category: nul(item.category),
    quantity: nul(item.quantity),
    quantity_unit: nul(item.quantityUnit),
    notes: nul(item.notes),
    source: item.source,
    source_item_id: uuidOr(item.sourceItemId, null),
    is_checked: item.isChecked,
    checked_by: uuidOr(item.checkedBy, null),
    checked_at: nul(item.checkedAt),
    priority: item.priority ?? 'normal',
    store: nul(item.store),
    aisle: nul(item.aisle),
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  }
}

export function shoppingItemFromRow(row: Tables<'shopping_list_items'>): ShoppingListItem {
  return {
    id: row.id,
    shoppingListId: row.shopping_list_id,
    name: row.name,
    category: opt(row.category) as ShoppingListItem['category'],
    quantity: optNum(row.quantity),
    quantityUnit: opt(row.quantity_unit) as ShoppingListItem['quantityUnit'],
    notes: opt(row.notes),
    source: row.source as ShoppingListItem['source'],
    sourceItemId: opt(row.source_item_id),
    isChecked: row.is_checked ?? false,
    checkedBy: opt(row.checked_by),
    checkedAt: optTs(row.checked_at),
    priority: (row.priority ?? 'normal') as ShoppingListItem['priority'],
    store: opt(row.store),
    aisle: opt(row.aisle),
    createdAt: ts(row.created_at),
    updatedAt: ts(row.updated_at),
  }
}

// --- recipes ---------------------------------------------------------------

export function recipeToRow(recipe: Recipe, ctx: RowContext): InsertRow<'recipes'> {
  return {
    id: recipe.id,
    household_id: ctx.householdId,
    name: recipe.name,
    description: nul(recipe.description),
    ingredients: recipe.ingredients as unknown as Json,
    instructions: recipe.instructions ?? [],
    prep_time_minutes: int(recipe.prepTimeMinutes),
    cook_time_minutes: int(recipe.cookTimeMinutes),
    servings: int(recipe.servings),
    difficulty: nul(recipe.difficulty),
    cuisine: nul(recipe.cuisine),
    tags: recipe.tags ?? [],
    dietary_info: recipe.dietaryInfo ?? [],
    image_url: nul(recipe.imageUrl),
    source_url: nul(recipe.sourceUrl),
    is_favorite: recipe.isFavorite,
    times_cooked: Math.round(recipe.timesCooked ?? 0),
    last_cooked_at: nul(recipe.lastCookedAt),
    rating: int(recipe.rating),
    notes: nul(recipe.notes),
    source: recipe.source,
    created_by: uuidOr(recipe.createdBy, ctx.userId),
    created_at: recipe.createdAt,
    updated_at: recipe.updatedAt,
  }
}

export function recipeFromRow(row: Tables<'recipes'>): Recipe {
  return {
    id: row.id,
    householdId: opt(row.household_id),
    name: row.name,
    description: opt(row.description),
    ingredients: (Array.isArray(row.ingredients) ? row.ingredients : []) as unknown as RecipeIngredient[],
    instructions: row.instructions ?? [],
    prepTimeMinutes: optNum(row.prep_time_minutes),
    cookTimeMinutes: optNum(row.cook_time_minutes),
    servings: optNum(row.servings),
    difficulty: opt(row.difficulty) as Recipe['difficulty'],
    cuisine: opt(row.cuisine),
    tags: row.tags ?? [],
    dietaryInfo: (row.dietary_info ?? []) as Recipe['dietaryInfo'],
    imageUrl: opt(row.image_url),
    sourceUrl: opt(row.source_url),
    isFavorite: row.is_favorite,
    timesCooked: row.times_cooked,
    lastCookedAt: optTs(row.last_cooked_at),
    rating: optNum(row.rating),
    notes: opt(row.notes),
    source: row.source as Recipe['source'],
    createdBy: opt(row.created_by),
    createdAt: ts(row.created_at),
    updatedAt: ts(row.updated_at),
  }
}

// --- staples ---------------------------------------------------------------

export function stapleToRow(staple: Staple, ctx: RowContext): InsertRow<'staples'> {
  return {
    id: staple.id,
    household_id: ctx.householdId,
    name: staple.name,
    category: staple.category,
    unit: staple.unit,
    min_quantity: staple.minQuantity,
    buy_quantity: staple.buyQuantity,
    daily_use: nul(staple.dailyUse),
    auto_add: staple.autoAdd,
    counted_at: staple.countedAt,
    skipped_at: nul(staple.skippedAt),
    role: nul(staple.role),
    created_at: staple.createdAt,
    updated_at: staple.updatedAt,
  }
}

export function stapleFromRow(row: Tables<'staples'>): Staple {
  return {
    id: row.id,
    name: row.name,
    category: row.category as Staple['category'],
    unit: row.unit as Staple['unit'],
    minQuantity: num(row.min_quantity),
    buyQuantity: num(row.buy_quantity),
    dailyUse: optNum(row.daily_use),
    autoAdd: row.auto_add,
    countedAt: ts(row.counted_at),
    skippedAt: optTs(row.skipped_at),
    role: opt(row.role) as Staple['role'],
    createdAt: ts(row.created_at),
    updatedAt: ts(row.updated_at),
  }
}

// --- meal_plan_entries -----------------------------------------------------

export function mealPlanEntryToRow(entry: MealPlanEntry, ctx: RowContext): InsertRow<'meal_plan_entries'> {
  return {
    id: entry.id,
    household_id: ctx.householdId,
    date: entry.date,
    slot: entry.slot,
    recipe_id: entry.recipeId,
    servings: entry.servings,
    status: entry.status,
    created_at: entry.createdAt,
    updated_at: entry.updatedAt,
  }
}

export function mealPlanEntryFromRow(row: Tables<'meal_plan_entries'>): MealPlanEntry {
  return {
    id: row.id,
    date: row.date,
    slot: row.slot as MealPlanEntry['slot'],
    recipeId: row.recipe_id,
    servings: num(row.servings),
    status: row.status as MealPlanEntry['status'],
    createdAt: ts(row.created_at),
    updatedAt: ts(row.updated_at),
  }
}

// --- allergy_profiles ------------------------------------------------------

export function allergyProfileToRow(profile: AllergyProfile, ctx: RowContext): InsertRow<'allergy_profiles'> {
  return {
    id: profile.id,
    household_id: ctx.householdId,
    name: profile.name,
    color: profile.color,
    allergens: profile.allergens as unknown as Json,
    custom_avoids: profile.customAvoids === undefined ? null : (profile.customAvoids as unknown as Json),
    created_at: profile.createdAt,
    updated_at: profile.updatedAt,
  }
}

export function allergyProfileFromRow(row: Tables<'allergy_profiles'>): AllergyProfile {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    color: row.color,
    allergens: (Array.isArray(row.allergens) ? row.allergens : []) as unknown as AllergyProfile['allergens'],
    customAvoids: row.custom_avoids === null ? undefined : (row.custom_avoids as unknown as AllergyProfile['customAvoids']),
    createdAt: ts(row.created_at),
    updatedAt: ts(row.updated_at),
  }
}

// --- allergy_saved_products ------------------------------------------------

export function savedProductToRow(saved: SavedProduct, ctx: RowContext): InsertRow<'allergy_saved_products'> {
  return {
    id: saved.id,
    household_id: ctx.householdId,
    gtin: saved.gtin,
    list: saved.list,
    name: saved.name,
    brand: saved.brand,
    created_at: saved.createdAt,
  }
}

export function savedProductFromRow(row: Tables<'allergy_saved_products'>): SavedProduct {
  return {
    id: row.id,
    gtin: row.gtin,
    list: row.list as SavedProduct['list'],
    name: row.name,
    brand: row.brand,
    createdAt: ts(row.created_at),
  }
}

// --- allergy_scans ---------------------------------------------------------

export function scanToRow(scan: ScanEntry, ctx: RowContext): InsertRow<'allergy_scans'> {
  return {
    id: scan.id,
    household_id: ctx.householdId,
    gtin: scan.gtin,
    overall: scan.overall,
    name: scan.name,
    brand: scan.brand,
    scanned_at: scan.scannedAt,
  }
}

export function scanFromRow(row: Tables<'allergy_scans'>): ScanEntry {
  return {
    id: row.id,
    gtin: row.gtin,
    overall: row.overall as ScanEntry['overall'],
    name: row.name,
    brand: row.brand,
    scannedAt: ts(row.scanned_at),
  }
}
