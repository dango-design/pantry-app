// Removing rows from the shopping list with an Undo, the way the web app's ShoppingListPage does it.

import { usePantryStore } from '@pantry/data'
import { findStaple, getStock } from '@pantry/core/stock'
import type { ShoppingListItem } from '@pantry/core'
import { showSnackbar } from '@/ui'
import { plural } from '@/text'

/**
 * Removes the items and returns a function that puts them back.
 *
 * Removing an unchecked, auto-added item of a low staple makes the store hold off adding it
 * again (it sets the staple's `skippedAt`). This works that out first, so Undo can clear the
 * hold too. `held` is how many items got a hold.
 */
function removeItems(items: ShoppingListItem[]): { undo: () => void; held: number } {
  const { inventory, staples, removeShoppingItem } = usePantryStore.getState()

  // Staple id -> its skippedAt before the removal
  const heldStaples = new Map<string, string | undefined>()
  for (const item of items) {
    if (item.source !== 'low_stock' || item.isChecked) continue
    const staple = findStaple(item.name, staples)
    if (staple && getStock(item.name, inventory, staples).status !== 'ok') heldStaples.set(staple.id, staple.skippedAt)
  }

  for (const item of items) removeShoppingItem(item.id)

  return {
    held: heldStaples.size,
    undo: () => {
      const { addShoppingItem, updateStaple } = usePantryStore.getState()
      // The store gives each item a new id and puts it last in the list
      for (const item of items) addShoppingItem(item)
      for (const [id, skippedAt] of heldStaples) updateStaple(id, { skippedAt })
    },
  }
}

/** Removes one row and shows "… removed from list" with Undo */
export function removeItemWithUndo(item: ShoppingListItem): void {
  // Use the row as it is now: a sync or a check-off may have changed it since it was drawn
  const current = usePantryStore.getState().shoppingList.find((entry) => entry.id === item.id)
  if (!current) return
  const { undo, held } = removeItems([current])
  showSnackbar(
    held > 0 ? `${current.name} removed. It will not be added again until you restock.` : `${current.name} removed from list`,
    { undo, duration: 5000 }
  )
}

/** Removes several rows (clear cart, clear list) and shows one message with Undo */
export function removeManyWithUndo(items: ShoppingListItem[], message: string): void {
  if (items.length === 0) return
  const { undo } = removeItems(items)
  showSnackbar(message, { undo, duration: 7000 })
}

/** "1 item", "3 items" */
export function itemCount(count: number): string {
  return plural(count, 'item')
}
