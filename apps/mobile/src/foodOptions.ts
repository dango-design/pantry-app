// Choice lists for food fields (category, storage place, unit), built from @pantry/core's constants
// so the labels and colors match the web app. Every tab's forms use these with SelectField,
// ChoiceChips or OptionSheet from '@/ui'. Owned by the app shell.

import { CATEGORIES, QUANTITY_UNITS, STORAGE_LOCATIONS } from '@pantry/core/constants'
import type { FoodCategory, QuantityUnit, StorageLocation } from '@pantry/core'
import type { SelectOption } from '@/ui'

export const CATEGORY_OPTIONS: SelectOption<FoodCategory>[] = (Object.keys(CATEGORIES) as FoodCategory[]).map((value) => ({
  value,
  label: CATEGORIES[value].label,
  dotColor: CATEGORIES[value].color,
}))

export const STORAGE_OPTIONS: SelectOption<StorageLocation>[] = Object.keys(STORAGE_LOCATIONS).map((value) => ({
  value,
  label: STORAGE_LOCATIONS[value].label,
  dotColor: STORAGE_LOCATIONS[value].color,
}))

export const UNIT_OPTIONS: SelectOption<QuantityUnit>[] = (Object.keys(QUANTITY_UNITS) as QuantityUnit[]).map((value) => ({
  value,
  label: QUANTITY_UNITS[value].label,
}))
