import type { Recipe, RecipeIngredient, FoodItem } from '@/types'
import { getDaysUntilExpiration } from './freshness'
import { nameContains } from './names'

export interface IngredientMatch {
  ingredient: RecipeIngredient
  matched: boolean
  matchedItem?: FoodItem
  isExpiring?: boolean // true if matched item expires within 3 days
}

export interface RecipeMatchResult {
  recipe: Recipe
  matchScore: number // 0-100
  availableIngredients: IngredientMatch[]
  missingIngredients: IngredientMatch[]
  expiringIngredientsUsed: number
}

// One name holds every word of the other, so "chicken" matches "Chicken Thighs"
// and "fresh basil" matches "Basil", but "ham" does not match "Graham Crackers"
function namesMatch(a: string, b: string): boolean {
  return nameContains(a, b) || nameContains(b, a)
}

/**
 * Check if a food item name matches a recipe ingredient name or one of its
 * substitutes. Names match by whole words, ignoring case, punctuation, and
 * plurals. A name with no words matches nothing.
 */
export function ingredientMatchesItem(ingredient: RecipeIngredient, item: FoodItem): boolean {
  return [ingredient.name, ...(ingredient.substitutes ?? [])].some((name) => namesMatch(name, item.name))
}

/**
 * Check if a food item is expiring soon (within 3 days)
 */
function isExpiringSoon(item: FoodItem): boolean {
  return getDaysUntilExpiration(item.expirationDate) <= 3
}

/**
 * Match a single recipe against the current inventory
 */
export function matchRecipeToInventory(
  recipe: Recipe,
  inventory: FoodItem[]
): RecipeMatchResult {
  const activeItems = inventory.filter((item) => item.status === 'active' && item.quantity > 0)
  const availableIngredients: IngredientMatch[] = []
  const missingIngredients: IngredientMatch[] = []
  let expiringIngredientsUsed = 0

  // Only count required ingredients for the score
  const requiredIngredients = recipe.ingredients.filter((ing) => !ing.isOptional)

  for (const ingredient of recipe.ingredients) {
    const matchedItem = activeItems.find((item) => ingredientMatchesItem(ingredient, item))

    if (matchedItem) {
      const expiring = isExpiringSoon(matchedItem)
      if (expiring) expiringIngredientsUsed++
      availableIngredients.push({
        ingredient,
        matched: true,
        matchedItem,
        isExpiring: expiring,
      })
    } else {
      missingIngredients.push({
        ingredient,
        matched: false,
      })
    }
  }

  // Score based on required ingredients only
  const requiredMatched = requiredIngredients.filter((ing) =>
    availableIngredients.some((a) => a.ingredient === ing)
  ).length
  const matchScore = requiredIngredients.length > 0
    ? Math.round((requiredMatched / requiredIngredients.length) * 100)
    : 100

  return {
    recipe,
    matchScore,
    availableIngredients,
    missingIngredients,
    expiringIngredientsUsed,
  }
}

/**
 * Match all recipes against inventory, sorted by priority:
 * 1. Recipes that use expiring ingredients first
 * 2. Then by match score (highest first)
 */
export function matchAllRecipes(
  recipes: Recipe[],
  inventory: FoodItem[]
): RecipeMatchResult[] {
  const results = recipes.map((recipe) => matchRecipeToInventory(recipe, inventory))

  return results.sort((a, b) => {
    // Prioritize recipes using expiring ingredients
    if (a.expiringIngredientsUsed !== b.expiringIngredientsUsed) {
      return b.expiringIngredientsUsed - a.expiringIngredientsUsed
    }
    // Then by match score
    return b.matchScore - a.matchScore
  })
}

/** Required ingredients in the pantry vs in the recipe (optional ones don't count) */
export function countRequiredIngredients(result: RecipeMatchResult): { have: number; total: number } {
  const total = result.recipe.ingredients.filter((ing) => !ing.isOptional).length
  const missing = result.missingIngredients.filter((m) => !m.ingredient.isOptional).length
  return { have: total - missing, total }
}
