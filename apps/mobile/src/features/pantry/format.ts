// Small helpers for the Pantry screens: text, choice lists, steps and dates.
// Category, storage and unit choices are shared by every tab, in src/foodOptions.ts.

import { format, parseISO } from 'date-fns'
import { QUANTITY_UNITS, STORAGE_LOCATIONS } from '@pantry/core/constants'
import { FOOD_ROLES, FOOD_ROLE_DESCRIPTIONS, FOOD_ROLE_LABELS } from '@pantry/core/foodRoles'
import type { FoodRole, QuantityUnit } from '@pantry/core'
import { router } from 'expo-router'
import { describeStock } from '@pantry/core/pantryMatch'
import { shownCount } from '@pantry/core/stockDisplay'
import type { StockInfo } from '@pantry/core/stock'
import { isDiscreteUnit } from '@pantry/core/units'
import type { QuickDate, SelectOption } from '@/ui'

// Shared with the other tabs (src/text.ts); re-exported so Pantry code imports one place
export { capitalize, plural } from '@/text'

/** "Fri, Dec 5" */
export function shortDate(date: string): string {
  return format(parseISO(date), 'EEE, MMM d')
}

/** "Dec 5, 2026" */
export function longDate(date: string): string {
  return format(parseISO(date), 'MMM d, yyyy')
}

export const ROLE_OPTIONS: SelectOption<FoodRole>[] = FOOD_ROLES.map((role) => ({
  value: role,
  label: FOOD_ROLE_LABELS[role],
  description: FOOD_ROLE_DESCRIPTIONS[role],
}))

/** "Refrigerator", or the stored text for a place the app does not know */
export function locationLabel(location: string): string {
  return STORAGE_LOCATIONS[location]?.label ?? location
}

/** "lb", or "" for count */
export function unitShortLabel(unit: QuantityUnit): string {
  return QUANTITY_UNITS[unit]?.shortLabel ?? ''
}

/** "About 3 in the pantry · expires in 8 months" for a product, from its soonest row and its total */
export function describeProductStock(stock: StockInfo): string | undefined {
  const soonest = stock.items[0]
  if (!soonest) return undefined
  const where = describeStock({ ...soonest, quantity: shownCount(stock), quantityUnit: stock.unit })
  return stock.isEstimate ? `About ${where}` : where
}

/** How much one tap of − or + changes an amount in this unit */
export function stepFor(unit: QuantityUnit): number {
  if (isDiscreteUnit(unit)) return 1
  if (unit === 'g' || unit === 'ml') return 25
  if (unit === 'oz' || unit === 'tbsp' || unit === 'tsp') return 1
  if (unit === 'lb' || unit === 'kg' || unit === 'l' || unit === 'gal' || unit === 'cup') return 0.25
  return 0.5
}

/** Opens the "Keep in stock" screen for a product */
export function openStaple(name: string) {
  router.push({ pathname: '/pantry/staple', params: { name } })
}

export const EXPIRY_CHOICES: QuickDate[] = [
  { label: '+3 days', days: 3 },
  { label: '+1 week', days: 7 },
  { label: '+2 weeks', days: 14 },
  { label: '+1 month', months: 1 },
  { label: '+3 months', months: 3 },
  { label: '+1 year', months: 12 },
]

export const PAST_CHOICES: QuickDate[] = [
  { label: 'Today', days: 0 },
  { label: 'Yesterday', days: -1 },
  { label: '2 days ago', days: -2 },
  { label: 'A week ago', days: -7 },
]
