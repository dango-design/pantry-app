import type { FoodItem } from '@/types'
import { formatExpirationText, getDaysUntilExpiration } from './freshness'
import { formatQuantity } from './mealPlan'
import { isDiscreteUnit } from './units'
import { isSameName, nameContains } from './names'

export { isSameName, normalizeName } from './names'

/**
 * The pantry item in stock that a shopping item's name refers to, if any.
 * An exact name match wins over a broader one ("milk" finding "Almond Milk").
 */
export function findInPantry(name: string, inventory: FoodItem[]): FoodItem | undefined {
  const inStock = inventory.filter((item) => item.status === 'active' && item.quantity > 0)
  return inStock.find((item) => isSameName(item.name, name)) ?? inStock.find((item) => nameContains(item.name, name))
}

/**
 * Low when at or below a quarter of what was bought, or down to the last one
 * of several (e.g. 1 of 6 eggs). Buying more of a low item needs no warning.
 */
export function isLowStock(item: FoodItem): boolean {
  if (!(item.originalQuantity > 0)) return false
  if (item.quantity <= item.originalQuantity * 0.25) return true
  return isDiscreteUnit(item.quantityUnit) && item.originalQuantity > 1 && item.quantity <= 1
}

/** A pantry item in stock and not running low: worth flagging before buying more */
export function findStockedInPantry(name: string, inventory: FoodItem[]): FoodItem | undefined {
  const match = findInPantry(name, inventory)
  return match && !isLowStock(match) ? match : undefined
}

const LOCATION_PHRASES: Record<string, string> = {
  refrigerator: 'in the fridge',
  freezer: 'in the freezer',
  pantry: 'in the pantry',
  counter: 'on the counter',
  spice_rack: 'on the spice rack',
}

/** Where something is, as a phrase: "in the fridge", "on the counter". "at home" for a place the app does not know */
export function locationPhrase(location: string): string {
  return LOCATION_PHRASES[location] ?? 'at home'
}

/** e.g. "2 in the fridge · expires in 1 week" */
export function describeStock(item: FoodItem): string {
  const where = locationPhrase(item.storageLocation)
  const days = getDaysUntilExpiration(item.expirationDate)
  const expiry = days < 0
    ? 'expired'
    : days <= 1
      ? `expires ${formatExpirationText(item.expirationDate).toLowerCase()}`
      : `expires in ${formatExpirationText(item.expirationDate)}`
  return `${formatQuantity(item.quantity, item.quantityUnit)} ${where} · ${expiry}`
}
