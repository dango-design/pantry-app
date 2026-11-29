// Choices for the shopping edit form that only this tab uses. Category, storage and unit choices
// are shared by every tab, in src/foodOptions.ts.

import type { ShoppingListItem } from '@pantry/core'
import type { SelectOption } from '@/ui'

export const PRIORITY_OPTIONS: SelectOption<ShoppingListItem['priority']>[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
]

/** A positive number from typed text ("2", "1.5", "1,5"), or undefined for empty or invalid text */
export function parsePositiveNumber(text: string): number | undefined {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() !== '' && Number.isFinite(value) && value > 0 ? value : undefined
}
