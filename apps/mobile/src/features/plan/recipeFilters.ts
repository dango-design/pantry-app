// Recipe list filters: the quick chips and the filter sheet, with the same options as the web app.

import type { DietaryRestriction } from '@pantry/core'
import type { RecipeMatchResult } from '@pantry/core/recipeMatching'
import { totalMinutes } from './recipeFormat'

export type QuickFilter = 'all' | 'can_cook' | 'almost' | 'quick' | 'favorites'
export type RecipeDifficulty = 'all' | 'easy' | 'medium' | 'hard'

export const QUICK_FILTERS: { key: QuickFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'can_cook', label: 'Can cook' },
  { key: 'almost', label: 'Almost' },
  { key: 'quick', label: 'Quick' },
  { key: 'favorites', label: 'Favorites' },
]

export const CUISINE_OPTIONS = ['All', 'American', 'Asian', 'Italian', 'Mexican', 'Japanese', 'Indian', 'Mediterranean', 'French']

export const DIFFICULTY_OPTIONS: { key: RecipeDifficulty; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'easy', label: 'Easy' },
  { key: 'medium', label: 'Medium' },
  { key: 'hard', label: 'Hard' },
]

/** The filter sheet's dietary choices (the recipe form also offers nut-free) */
export const FILTER_DIETARY_OPTIONS: { key: DietaryRestriction; label: string }[] = [
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'gluten_free', label: 'Gluten-free' },
  { key: 'dairy_free', label: 'Dairy-free' },
  { key: 'low_carb', label: 'Low carb' },
  { key: 'keto', label: 'Keto' },
]

export const MAX_COOK_TIME_OPTIONS = [
  { key: 0, label: 'Any' },
  { key: 15, label: '15 min' },
  { key: 30, label: '30 min' },
  { key: 60, label: '1 hour' },
]

export interface SheetFilters {
  cuisine: string
  difficulty: RecipeDifficulty
  dietary: DietaryRestriction[]
  /** 0 means any */
  maxMinutes: number
}

export const NO_FILTERS: SheetFilters = { cuisine: 'All', difficulty: 'all', dietary: [], maxMinutes: 0 }

export function countActiveFilters(filters: SheetFilters): number {
  return (
    (filters.cuisine === 'All' ? 0 : 1) +
    (filters.difficulty === 'all' ? 0 : 1) +
    filters.dietary.length +
    (filters.maxMinutes === 0 ? 0 : 1)
  )
}

/** Search, quick chip and sheet filters, in that order, like the web Recipes page */
export function filterRecipes(
  results: RecipeMatchResult[],
  query: string,
  quick: QuickFilter,
  filters: SheetFilters
): RecipeMatchResult[] {
  let out = results
  const q = query.trim().toLowerCase()
  if (q) {
    out = out.filter(
      (r) =>
        r.recipe.name.toLowerCase().includes(q) ||
        r.recipe.description?.toLowerCase().includes(q) ||
        r.recipe.tags.some((t) => t.toLowerCase().includes(q))
    )
  }

  switch (quick) {
    case 'can_cook':
      out = out.filter((r) => r.matchScore === 100)
      break
    case 'almost':
      out = out.filter((r) => r.matchScore >= 80)
      break
    case 'quick':
      out = out.filter((r) => {
        const total = totalMinutes(r.recipe)
        return total > 0 && total <= 30
      })
      break
    case 'favorites':
      out = out.filter((r) => r.recipe.isFavorite)
      break
  }

  if (filters.cuisine !== 'All') out = out.filter((r) => r.recipe.cuisine === filters.cuisine)
  if (filters.difficulty !== 'all') out = out.filter((r) => r.recipe.difficulty === filters.difficulty)
  if (filters.dietary.length > 0) {
    out = out.filter((r) => filters.dietary.every((d) => r.recipe.dietaryInfo.includes(d)))
  }
  if (filters.maxMinutes > 0) {
    out = out.filter((r) => {
      const total = totalMinutes(r.recipe)
      return total > 0 && total <= filters.maxMinutes
    })
  }
  return out
}
