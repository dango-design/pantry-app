// Put recipe ingredients on the shopping list, the way the web recipe page does.

import { usePantryStore } from '@pantry/data'
import type { QuantityUnit, ShoppingListItem } from '@pantry/core'

export interface IngredientToBuy {
  name: string
  quantity: number
  unit: QuantityUnit
}

/** Adds each ingredient as a shopping item and returns the new items (for undo) */
export function addIngredientsToList(ingredients: IngredientToBuy[]): ShoppingListItem[] {
  const { addShoppingItem } = usePantryStore.getState()
  return ingredients.map((ingredient) =>
    addShoppingItem({
      shoppingListId: 'demo-list',
      name: ingredient.name,
      quantity: Math.round(ingredient.quantity * 100) / 100,
      quantityUnit: ingredient.unit,
      isChecked: false,
      source: 'recipe',
      priority: 'normal',
    })
  )
}

export function removeFromList(items: ShoppingListItem[]) {
  const { removeShoppingItem } = usePantryStore.getState()
  for (const item of items) removeShoppingItem(item.id)
}
