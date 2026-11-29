// Small text helpers for recipe and plan screens.

import type { Recipe, RecipeIngredient } from '@pantry/core'
import { formatQuantity } from '@pantry/core/mealPlan'

/** Prep plus cook time in minutes; 0 when neither is set */
export function totalMinutes(recipe: Recipe): number {
  return (recipe.prepTimeMinutes || 0) + (recipe.cookTimeMinutes || 0)
}

export function difficultyLabel(difficulty?: Recipe['difficulty']): string {
  switch (difficulty) {
    case 'easy':
      return 'Easy'
    case 'medium':
      return 'Medium'
    case 'hard':
      return 'Hard'
    default:
      return ''
  }
}

// Shared with the other tabs (src/text.ts); re-exported so Plan code imports one place
export { capitalize, plural } from '@/text'

/** "2 tbsp olive oil", "3 eggs". `factor` scales the amount for more or fewer servings. */
export function formatIngredient(ingredient: RecipeIngredient, factor = 1): string {
  return `${formatQuantity(ingredient.quantity * factor, ingredient.unit)} ${ingredient.name}`
}

/** How much to scale a recipe's amounts to cook `servings` portions */
export function servingsFactor(recipe: Recipe, servings: number): number {
  return recipe.servings ? servings / recipe.servings : 1
}
