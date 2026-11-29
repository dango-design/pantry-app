import { category, categoryChip, categoryTone, location } from '@pantry/tokens'
import type { FoodCategory, StorageLocation, QuantityUnit } from './types'

// Category configuration with colors and icons. Colors come from @pantry/tokens.
// color: the bright brand color for strips, badges and icons.
// chipColor: a darker shade of the same hue, the background of a selected chip with white text (at least 4.5:1).
export const CATEGORIES: Record<FoodCategory, { label: string; color: string; chipColor: string; icon: string }> = {
  produce: { label: 'Produce', color: category.produce, chipColor: categoryChip.produce, icon: 'leaf' },
  dairy: { label: 'Dairy', color: category.dairy, chipColor: categoryChip.dairy, icon: 'milk' },
  meat: { label: 'Meat', color: category.meat, chipColor: categoryChip.meat, icon: 'beef' },
  seafood: { label: 'Seafood', color: category.seafood, chipColor: categoryChip.seafood, icon: 'fish' },
  bakery: { label: 'Bakery', color: category.bakery, chipColor: categoryChip.bakery, icon: 'croissant' },
  frozen: { label: 'Frozen', color: category.frozen, chipColor: categoryChip.frozen, icon: 'snowflake' },
  pantry: { label: 'Pantry', color: category.pantry, chipColor: categoryChip.pantry, icon: 'package' },
  beverages: { label: 'Beverages', color: category.beverages, chipColor: categoryChip.beverages, icon: 'cup-soda' },
  condiments: { label: 'Condiments', color: category.condiments, chipColor: categoryChip.condiments, icon: 'droplet' },
  snacks: { label: 'Snacks', color: category.snacks, chipColor: categoryChip.snacks, icon: 'cookie' },
  prepared: { label: 'Prepared', color: category.prepared, chipColor: categoryChip.prepared, icon: 'utensils' },
  other: { label: 'Other', color: category.other, chipColor: categoryChip.other, icon: 'box' },
}

// Softer per-category tones for item cards and image placeholders (the vibrant CATEGORIES colors stay on chips/badges).
// strip: card color strip, tint: placeholder tile background, ink: placeholder icon (at least 4.5:1 on tint)
export const CATEGORY_TONES: Record<FoodCategory, { strip: string; tint: string; ink: string }> = categoryTone

// Storage location configuration
export const STORAGE_LOCATIONS: Record<StorageLocation, { label: string; color: string; icon: string }> = {
  refrigerator: { label: 'Refrigerator', color: location.refrigerator, icon: 'refrigerator' },
  freezer: { label: 'Freezer', color: location.freezer, icon: 'snowflake' },
  pantry: { label: 'Pantry', color: location.pantry, icon: 'archive' },
  counter: { label: 'Counter', color: location.counter, icon: 'layout-grid' },
  spice_rack: { label: 'Spice rack', color: location.spice_rack, icon: 'flame' },
}

// Quantity units with labels
export const QUANTITY_UNITS: Record<QuantityUnit, { label: string; shortLabel: string }> = {
  count: { label: 'Count', shortLabel: '' },
  oz: { label: 'Ounces', shortLabel: 'oz' },
  lb: { label: 'Pounds', shortLabel: 'lb' },
  g: { label: 'Grams', shortLabel: 'g' },
  kg: { label: 'Kilograms', shortLabel: 'kg' },
  ml: { label: 'Milliliters', shortLabel: 'ml' },
  l: { label: 'Liters', shortLabel: 'L' },
  gal: { label: 'Gallons', shortLabel: 'gal' },
  cup: { label: 'Cups', shortLabel: 'cup' },
  tbsp: { label: 'Tablespoons', shortLabel: 'tbsp' },
  tsp: { label: 'Teaspoons', shortLabel: 'tsp' },
  unit: { label: 'Unit', shortLabel: '' },
  pack: { label: 'Pack', shortLabel: 'pk' },
  bunch: { label: 'Bunch', shortLabel: 'bunch' },
  dozen: { label: 'Dozen', shortLabel: 'dz' },
}

// Default storage location by category
export const DEFAULT_STORAGE_LOCATIONS: Record<FoodCategory, StorageLocation> = {
  produce: 'refrigerator',
  dairy: 'refrigerator',
  meat: 'refrigerator',
  seafood: 'refrigerator',
  bakery: 'counter',
  frozen: 'freezer',
  pantry: 'pantry',
  beverages: 'refrigerator',
  condiments: 'refrigerator',
  snacks: 'pantry',
  prepared: 'refrigerator',
  other: 'refrigerator',
}

// Default expiration days by category and storage location
export const DEFAULT_EXPIRATION_DAYS: Record<FoodCategory, Record<string, number>> = {
  produce: { refrigerator: 7, counter: 5, freezer: 180 },
  dairy: { refrigerator: 14, freezer: 90 },
  meat: { refrigerator: 3, freezer: 180 },
  seafood: { refrigerator: 2, freezer: 180 },
  bakery: { counter: 5, refrigerator: 10, freezer: 90 },
  frozen: { freezer: 180 },
  pantry: { pantry: 365, refrigerator: 365, spice_rack: 1095 },
  beverages: { refrigerator: 30, pantry: 180 },
  condiments: { refrigerator: 180, pantry: 365, spice_rack: 1095 },
  snacks: { pantry: 90 },
  prepared: { refrigerator: 4, freezer: 90 },
  other: { refrigerator: 7, pantry: 30, freezer: 90 },
}

// Freshness thresholds
export const FRESHNESS_THRESHOLDS = {
  fresh: 50, // > 50% of shelf life remaining
  useSoon: 25, // 25-50% remaining
  expiring: 0, // < 3 days or < 25% remaining
}
