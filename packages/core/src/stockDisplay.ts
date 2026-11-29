import { formatQuantity } from './mealPlan'
import { roundStockCount, type StockInfo } from './stock'
import type { QuantityUnit } from './types'
import { isDiscreteUnit } from './units'

// Numbers and phrases the pantry screens show for a product's stock.
// These two used to sit in the web app's stockHelpers.ts. They read no store.

/** The number shown for a product: the rounded estimate for a staple, otherwise the counted amount */
export function shownCount(stock: StockInfo): number {
  return stock.isEstimate ? roundStockCount(stock.estimated, stock.unit) : stock.counted
}

/** "About 1 a day", "About 1 every 3 days", "About 0.5 lb a day" */
export function describeDailyUse(rate: number, unit: QuantityUnit): string {
  const days = Math.round(1 / rate)
  if (isDiscreteUnit(unit) && days >= 2) return `About ${formatQuantity(1, unit)} every ${days} days`
  const amount = rate >= 1 ? Math.round(rate * 10) / 10 : Math.round(rate * 100) / 100
  return `About ${formatQuantity(amount, unit)} a day`
}
