import { usePantryStore } from './pantryStore'
import { findStaple, getStock, productKey } from '@pantry/core/stock'
import type { FoodItem, Staple } from '@pantry/core'

// Helpers the pantry screens share for product-level changes.
// They read and write the store directly, so they work outside components.

/**
 * Remembers a product's pantry rows and its staple's dates. Call it before
 * changing the product. The function it returns puts everything back.
 *
 * Restoring a row's quantity marks a staple as counted now, which would stop
 * the estimate from going down for the days already passed. So the staple's
 * `countedAt` goes back last.
 */
export function snapshotStock(name: string): () => void {
  const before = usePantryStore.getState()
  const key = productKey(name)
  const rows = before.inventory.filter((item) => productKey(item.name) === key)
  const staple = findStaple(name, before.staples)
  const listIds = new Set(before.shoppingList.map((item) => item.id))

  return () => {
    const { updateItem, updateStaple, removeShoppingItem } = usePantryStore.getState()

    for (const saved of rows) {
      const current = usePantryStore.getState().inventory.find((item) => item.id === saved.id)
      if (!current) continue
      const unchanged =
        current.quantity === saved.quantity &&
        current.status === saved.status &&
        current.expirationDate === saved.expirationDate
      if (unchanged) continue
      updateItem(saved.id, {
        quantity: saved.quantity,
        status: saved.status,
        consumedAt: saved.consumedAt,
        // Bringing back a used-up row can give it a new date. Put the old one back too.
        expirationDate: saved.expirationDate,
        expirationSource: saved.expirationSource,
        freshnessScore: saved.freshnessScore,
        // Undo is not a new touch, and the servings were for the old amount
        touchedAt: saved.touchedAt,
        servings: saved.servings,
      })
    }

    if (!staple) return
    updateStaple(staple.id, { countedAt: staple.countedAt, skippedAt: staple.skippedAt })

    // Running out can put a staple on the shopping list automatically. When
    // the product is back above its minimum, take that new list item off.
    const after = usePantryStore.getState()
    if (getStock(name, after.inventory, after.staples).status !== 'ok') return
    for (const listItem of after.shoppingList) {
      const addedSince = !listIds.has(listItem.id)
      if (addedSince && !listItem.isChecked && listItem.source === 'low_stock' && productKey(listItem.name) === key) {
        removeShoppingItem(listItem.id)
      }
    }
  }
}

/** Takes a product to zero: every row in stock is marked used up */
export function emptyProduct(name: string): void {
  usePantryStore.getState().setStock(name, 0)

  // setStock skips rows whose unit it cannot convert. Use those up one by one.
  const key = productKey(name)
  const { inventory, consumeItem } = usePantryStore.getState()
  for (const item of inventory) {
    if (productKey(item.name) === key && item.status === 'active' && item.quantity > 0) {
      consumeItem(item.id, item.quantity)
    }
  }
}

// Rows of a product that still hold some of it
function rowsInStock(name: string): FoodItem[] {
  const key = productKey(name)
  return usePantryStore
    .getState()
    .inventory.filter((item) => productKey(item.name) === key && item.status === 'active' && item.quantity > 0)
}

/**
 * Takes a product to zero like emptyProduct, but marks the rows thrown out
 * (status `discarded`) instead of used up. Nothing in the app shows waste
 * yet; the status keeps the record. Use snapshotStock first for undo.
 */
export function discardProduct(name: string): void {
  const ids = new Set(rowsInStock(name).map((item) => item.id))
  emptyProduct(name)
  const { inventory, updateItem } = usePantryStore.getState()
  for (const item of inventory) {
    if (ids.has(item.id) && item.status === 'consumed') updateItem(item.id, { status: 'discarded' })
  }
}

/**
 * "Still have it": marks every row of a product in stock as touched now,
 * without changing the amount. Returns a function that puts the old times back.
 */
export function markProductTouched(name: string, now: Date = new Date()): () => void {
  const rows = rowsInStock(name)
  const nowIso = now.toISOString()
  for (const row of rows) usePantryStore.getState().updateItem(row.id, { touchedAt: nowIso })
  return () => {
    for (const row of rows) usePantryStore.getState().updateItem(row.id, { touchedAt: row.touchedAt })
  }
}

/**
 * Puts back a staple that was removed. Removing it wrote the estimate into the
 * pantry rows, so the restored staple counts from now, not from its old date.
 */
export function restoreStaple(staple: Staple): void {
  const { addStaple, updateStaple } = usePantryStore.getState()
  const restored = addStaple({
    name: staple.name,
    category: staple.category,
    unit: staple.unit,
    minQuantity: staple.minQuantity,
    buyQuantity: staple.buyQuantity,
    dailyUse: staple.dailyUse,
    autoAdd: staple.autoAdd,
  })
  updateStaple(restored.id, { skippedAt: staple.skippedAt })
}
