// Product-level actions the Pantry screens share. Each one remembers the rows first
// (snapshotStock), so the message it shows can offer an exact undo.
//
// Each takes the function that shows the message. Most screens pass showMessage; the item
// screen passes its own, so it can go back after a product is used up.

import { discardProduct, emptyProduct, markProductTouched, snapshotStock, usePantryStore } from '@pantry/data'
import { shownCount } from '@pantry/core/stockDisplay'
import { formatStockCount, getStock } from '@pantry/core/stock'
import { showSnackbar } from '@/ui'

/** Shows a message, with Undo when `undo` is given */
export type ShowMessage = (text: string, undo?: () => void) => void

/** The snackbar, in the shape the Pantry actions take */
export const showMessage: ShowMessage = (text, undo) => showSnackbar(text, { undo })

/** "Used it all": the whole product goes to zero */
export function markUsedUp(name: string, notify: ShowMessage): void {
  const restore = snapshotStock(name)
  emptyProduct(name)
  notify(`${name} removed from pantry`, restore)
}

/** One down or up: "Used one Eggs. About 3 left" */
export function adjustOne(name: string, delta: 1 | -1, notify: ShowMessage): void {
  const restore = snapshotStock(name)
  usePantryStore.getState().adjustStock(name, delta)
  const after = usePantryStore.getState()
  const stock = getStock(name, after.inventory, after.staples)
  if (shownCount(stock) <= 0) {
    notify(`You are out of ${name}`, restore)
    return
  }
  notify(`${delta < 0 ? 'Used one' : 'Added one'} ${name}. ${formatStockCount(stock)} left`, restore)
}

/** "Still have it": marks the product touched now, without changing the amount */
export function stillHave(name: string, notify: ShowMessage): void {
  const undo = markProductTouched(name)
  notify(`${name} marked as still here`, undo)
}

/** "Threw it out": like used up, but recorded as thrown out */
export function threwOut(name: string, notify: ShowMessage): void {
  const restore = snapshotStock(name)
  discardProduct(name)
  notify(`${name} thrown out`, restore)
}
