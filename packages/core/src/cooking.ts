import type { MealPlanEntry, Recipe } from './types'
import { todayDateString } from './dates'
import { MEAL_SLOTS } from './mealPlan'
import type { IngredientMatch, RecipeMatchResult } from './recipeMatching'
import { convertQuantity, roundQuantity } from './units'

/**
 * The planned meal that cooking a recipe checks off: the one with `entryId`
 * (opened from the plan), otherwise today's earliest planned meal of that
 * recipe. Cooked and skipped meals are never picked.
 */
export function findMealToCook(
  mealPlan: MealPlanEntry[],
  recipeId: string,
  entryId?: string | null,
  today = todayDateString(),
): MealPlanEntry | undefined {
  const planned = mealPlan.filter((e) => e.recipeId === recipeId && e.status === 'planned')
  const slotIndex = (e: MealPlanEntry) => MEAL_SLOTS.findIndex((s) => s.key === e.slot)
  return (
    planned.find((e) => e.id === entryId) ??
    planned.filter((e) => e.date === today).sort((a, b) => slotIndex(a) - slotIndex(b))[0]
  )
}

/**
 * How much of the matched pantry item an ingredient uses, in the pantry item's
 * unit, for `scale` times the recipe. Never more than the pantry has. null when
 * the units can't be converted (e.g. 1 cup of spinach from a 1 pack item).
 */
export function getPantryAmount(match: IngredientMatch, scale = 1): number | null {
  if (!match.matchedItem) return null
  const converted = convertQuantity(match.ingredient.quantity * scale, match.ingredient.unit, match.matchedItem.quantityUnit)
  if (converted === null) return null
  return roundQuantity(Math.min(converted, match.matchedItem.quantity))
}

/**
 * What the "How much did you use?" fields start with, as text, by the
 * ingredient's index in the recipe. Empty where the recipe's unit doesn't
 * convert to the pantry's, so nothing is deducted by guesswork. Ingredients
 * the pantry doesn't have are left out.
 */
export function getCookAmounts(recipe: Recipe, matchResult: RecipeMatchResult, scale = 1): Record<number, string> {
  const amounts: Record<number, string> = {}
  for (const match of matchResult.availableIngredients) {
    const amount = getPantryAmount(match, scale)
    amounts[recipe.ingredients.indexOf(match.ingredient)] = amount === null ? '' : String(amount)
  }
  return amounts
}
