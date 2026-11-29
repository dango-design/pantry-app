// The synced tables: which store collection each one fills, how to map it,
// and how its rows are scoped to the household.
//
// The order matters. The outbox sends writes in the order they were queued,
// and one change can touch several collections (deleting a recipe also
// removes its meal plan entries). Collections are diffed in this order, so a
// recipe is written before the plan entries that point at it.

import type { Database } from '@pantry/core/database'
import type { RowContext } from './mappers'
import * as m from './mappers'

export type SyncTableName =
  | 'food_items'
  | 'shopping_list_items'
  | 'recipes'
  | 'meal_plan_entries'
  | 'staples'
  | 'allergy_profiles'
  | 'allergy_saved_products'
  | 'allergy_scans'

export type StoreName = 'pantry' | 'allergy'

type AnyRow = Database['pantry']['Tables'][SyncTableName]['Row']

export interface TableSpec {
  table: SyncTableName
  store: StoreName
  /** The collection in the store's state */
  key: string
  toRow: (item: never, ctx: RowContext) => Record<string, unknown>
  fromRow: (row: never) => { id: string }
  /** The column that ties a row to this household, and so the realtime filter */
  scopeColumn: 'household_id' | 'shopping_list_id'
  /** How hydrate orders rows, to match the order the store keeps them in */
  order: { column: string; ascending: boolean }
  /**
   * A column that names the person who wrote the row, which the INSERT policy
   * requires to be the current user. Set to the current user when a row is
   * inserted (for example re-created after another device deleted it).
   */
  insertOwnerColumn?: string
  /**
   * Columns added by a migration that may not be applied yet, with the domain
   * field each one holds. Until the column exists the field is kept on the
   * device only, and a row read from the server keeps the local value.
   */
  optionalColumns?: Record<string, string>
  /** Added by 20261128000200_sync_tables.sql. Until it is applied, requests fail and the local rows are kept. */
  newTable?: boolean
}

function spec<Item extends { id: string }, Row extends AnyRow>(s: {
  table: SyncTableName
  store: StoreName
  key: string
  toRow: (item: Item, ctx: RowContext) => object
  fromRow: (row: Row) => Item
  scopeColumn: TableSpec['scopeColumn']
  order: TableSpec['order']
  insertOwnerColumn?: string
  optionalColumns?: Record<string, string>
  newTable?: boolean
}): TableSpec {
  return s as unknown as TableSpec
}

export const TABLES: TableSpec[] = [
  spec({
    table: 'food_items', store: 'pantry', key: 'inventory',
    toRow: m.foodItemToRow, fromRow: m.foodItemFromRow,
    scopeColumn: 'household_id', order: { column: 'created_at', ascending: true },
    insertOwnerColumn: 'added_by',
    optionalColumns: { gtin: 'gtin' },
  }),
  spec({
    table: 'shopping_list_items', store: 'pantry', key: 'shoppingList',
    toRow: m.shoppingItemToRow, fromRow: m.shoppingItemFromRow,
    scopeColumn: 'shopping_list_id', order: { column: 'created_at', ascending: true },
  }),
  spec({
    table: 'recipes', store: 'pantry', key: 'recipes',
    toRow: m.recipeToRow, fromRow: m.recipeFromRow,
    scopeColumn: 'household_id', order: { column: 'created_at', ascending: true },
  }),
  spec({
    table: 'meal_plan_entries', store: 'pantry', key: 'mealPlan',
    toRow: m.mealPlanEntryToRow, fromRow: m.mealPlanEntryFromRow,
    scopeColumn: 'household_id', order: { column: 'created_at', ascending: true },
    newTable: true,
  }),
  spec({
    table: 'staples', store: 'pantry', key: 'staples',
    toRow: m.stapleToRow, fromRow: m.stapleFromRow,
    scopeColumn: 'household_id', order: { column: 'created_at', ascending: true },
    newTable: true,
  }),
  spec({
    table: 'allergy_profiles', store: 'allergy', key: 'profiles',
    toRow: m.allergyProfileToRow, fromRow: m.allergyProfileFromRow,
    scopeColumn: 'household_id', order: { column: 'created_at', ascending: true },
    newTable: true,
  }),
  spec({
    table: 'allergy_saved_products', store: 'allergy', key: 'saved',
    toRow: m.savedProductToRow, fromRow: m.savedProductFromRow,
    // The store keeps the newest first
    scopeColumn: 'household_id', order: { column: 'created_at', ascending: false },
    newTable: true,
  }),
  spec({
    table: 'allergy_scans', store: 'allergy', key: 'scans',
    toRow: m.scanToRow, fromRow: m.scanFromRow,
    scopeColumn: 'household_id', order: { column: 'scanned_at', ascending: false },
    newTable: true,
  }),
]

export function tableSpec(table: SyncTableName): TableSpec {
  const found = TABLES.find((t) => t.table === table)
  if (!found) throw new Error(`Not a synced table: ${table}`)
  return found
}

/** Maps a server row to the domain object, keeping local values for columns the server does not have yet. */
export function fromServerRow(specOf: TableSpec, row: Record<string, unknown>, local: { id: string } | undefined): { id: string } {
  const item = specOf.fromRow(row as never) as Record<string, unknown> & { id: string }
  if (local && specOf.optionalColumns) {
    for (const [column, field] of Object.entries(specOf.optionalColumns)) {
      if (!(column in row)) {
        const value = (local as Record<string, unknown>)[field]
        if (value !== undefined) item[field] = value
      }
    }
  }
  return item
}
