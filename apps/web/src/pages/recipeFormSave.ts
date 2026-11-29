import type { Recipe } from '@pantry/core/types'

/** The recipe fields the recipe form lets you edit. */
export type RecipeFormFields = Pick<
  Recipe,
  | 'name'
  | 'description'
  | 'ingredients'
  | 'instructions'
  | 'prepTimeMinutes'
  | 'cookTimeMinutes'
  | 'servings'
  | 'difficulty'
  | 'cuisine'
  | 'tags'
  | 'dietaryInfo'
  | 'imageUrl'
  | 'sourceUrl'
  | 'notes'
>

export type NewRecipe = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>

export type RecipeSave =
  | { kind: 'update'; id: string; updates: RecipeFormFields }
  | { kind: 'add'; recipe: NewRecipe }

/**
 * Decides what the recipe form sends to the store.
 *
 * An edit sends only the form's own fields. The store merges them into the
 * saved recipe, so the favorite flag, cooked count, last-cooked date, rating,
 * source and author stay as they were. A new recipe gets starting values for
 * those fields.
 */
export function planRecipeSave(
  fields: RecipeFormFields,
  editingId: string | undefined,
  owner: { householdId: string; createdBy: string },
): RecipeSave {
  if (editingId) {
    return { kind: 'update', id: editingId, updates: fields }
  }
  return {
    kind: 'add',
    recipe: {
      ...fields,
      householdId: owner.householdId,
      isFavorite: false,
      timesCooked: 0,
      source: 'user',
      createdBy: owner.createdBy,
    },
  }
}
