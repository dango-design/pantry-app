// "I made this": how much of each pantry item the recipe used. Done cooking takes those amounts out of
// the pantry and counts the recipe as cooked; the snackbar on the recipe page can undo both.
// Like the web app's cook dialog. A full screen rather than a sheet, so the number fields stay above
// the keyboard. /plan/recipe/cook?id=<recipe>&servings=<n>

import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { matchRecipeToInventory, type IngredientMatch } from '@pantry/core/recipeMatching'
import { convertQuantity, formatUnit, roundQuantity } from '@pantry/core/units'
import { Button, Card, EmptyState, Screen, Text, TextField, colors, showSnackbar, spacing } from '@/ui'
import { formatIngredient, servingsFactor } from '@/features/plan'

// How much of the matched pantry item an ingredient uses, in the pantry item's unit.
// null when the units can't be converted (e.g. 1 cup of spinach from a 1 pack item).
function getPantryAmount(match: IngredientMatch, factor: number): number | null {
  if (!match.matchedItem) return null
  const converted = convertQuantity(match.ingredient.quantity * factor, match.ingredient.unit, match.matchedItem.quantityUnit)
  if (converted === null) return null
  return roundQuantity(Math.min(converted, match.matchedItem.quantity))
}

export default function CookScreen() {
  const { id, servings } = useLocalSearchParams<{ id: string; servings?: string }>()
  const recipe = usePantryStore((s) => s.recipes.find((r) => r.id === id))
  const inventory = usePantryStore((s) => s.inventory)

  // Matched against the pantry once, so the list does not shift while you type
  const [matchResult] = useState(() => (recipe ? matchRecipeToInventory(recipe, inventory) : null))
  const factor = recipe ? servingsFactor(recipe, Number(servings) || recipe.servings || 1) : 1

  // Amount used per ingredient index, in the matched pantry item's unit. Prefilled only where the
  // recipe unit converts to the pantry unit, so nothing is taken out by guesswork.
  const [usedAmounts, setUsedAmounts] = useState<Record<number, string>>(() => {
    const amounts: Record<number, string> = {}
    if (!recipe || !matchResult) return amounts
    for (const match of matchResult.availableIngredients) {
      const amount = getPantryAmount(match, factor)
      amounts[recipe.ingredients.indexOf(match.ingredient)] = amount === null ? '' : String(amount)
    }
    return amounts
  })

  const matchByIngredient = useMemo(
    () => new Map(matchResult?.availableIngredients.map((m) => [m.ingredient, m]) ?? []),
    [matchResult]
  )

  if (!recipe || !matchResult) {
    return (
      <Screen>
        <EmptyState icon="restaurant-outline" title="Recipe not found" action={{ label: 'Go back', onPress: () => router.back() }} />
      </Screen>
    )
  }

  const handleCook = () => {
    const { consumeItem, markRecipeCooked } = usePantryStore.getState()
    // Quantities before cooking, for undo
    const previousQuantities = new Map<string, number>()
    for (const match of matchResult.availableIngredients) {
      const item = match.matchedItem
      if (!item) continue
      const amount = Number(usedAmounts[recipe.ingredients.indexOf(match.ingredient)]?.replace(',', '.'))
      if (!(amount > 0)) continue
      if (!previousQuantities.has(item.id)) {
        const current = usePantryStore.getState().inventory.find((i) => i.id === item.id)
        previousQuantities.set(item.id, current?.quantity ?? item.quantity)
      }
      consumeItem(item.id, amount)
    }

    const before = { timesCooked: recipe.timesCooked, lastCookedAt: recipe.lastCookedAt }
    markRecipeCooked(recipe.id)
    router.back()
    showSnackbar(`Marked "${recipe.name}" as cooked!`, {
      undo: () => {
        const { updateItem, updateRecipe } = usePantryStore.getState()
        for (const [itemId, quantity] of previousQuantities) {
          updateItem(itemId, { quantity, status: 'active', consumedAt: undefined })
        }
        updateRecipe(recipe.id, before)
      },
    })
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <Button title="Cancel" variant="secondary" onPress={() => router.back()} style={styles.flex} fullWidth />
          <Button title="Done cooking" icon="checkmark" onPress={handleCook} style={styles.flex} fullWidth />
        </View>
      }
    >
      <Text variant="subheading">{recipe.name}</Text>
      <Text variant="body" tone="secondary">
        How much did you use? We&apos;ll deduct it from your pantry.
      </Text>

      <Card>
        <View style={styles.list}>
          {recipe.ingredients.map((ingredient, index) => {
            const match = matchByIngredient.get(ingredient)
            const item = match?.matchedItem
            const label = formatIngredient(ingredient, factor)

            if (!match || !item) {
              return (
                <Text key={index} variant="body" tone="subtle">
                  {label} (not in pantry)
                </Text>
              )
            }

            const unit = formatUnit(item.quantityUnit) || 'count'
            const convertible = getPantryAmount(match, factor) !== null
            return (
              <View key={index} style={styles.row}>
                <View style={styles.rowTop}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{label}</Text>
                    <Text variant="caption" tone="secondary" numberOfLines={1}>
                      Pantry: {item.name} · {item.quantity} {unit}
                    </Text>
                  </View>
                  <View style={styles.amount}>
                    <TextField
                      value={usedAmounts[index] ?? ''}
                      onChangeText={(text) => setUsedAmounts((prev) => ({ ...prev, [index]: text }))}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      accessibilityLabel={`Amount of ${item.name} used, in ${unit}`}
                      style={styles.amountInput}
                    />
                  </View>
                  <Text variant="body" tone="secondary" style={styles.unit}>
                    {unit}
                  </Text>
                </View>
                {!convertible && (
                  <Text variant="caption" style={{ color: colors.warning }}>
                    Recipe is in {formatUnit(ingredient.unit) || 'count'}, pantry is in {unit}. Enter how much you used.
                  </Text>
                )}
              </View>
            )
          })}
        </View>
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { flexDirection: 'row', gap: spacing[3] },
  list: { gap: spacing[3] },
  row: { gap: spacing[1] },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  amount: { width: 84 },
  amountInput: { textAlign: 'right' },
  unit: { width: 44 },
})
