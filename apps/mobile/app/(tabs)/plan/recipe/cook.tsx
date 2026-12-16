// "I made this": how much of each pantry item the recipe used. Done cooking takes those amounts out of
// the pantry, counts the recipe as cooked and checks off the planned meal it was cooked for; the
// snackbar on the screen you came from can undo all three.
// Like the web app's cook dialog. A full screen rather than a sheet, so the number fields stay above
// the keyboard. /plan/recipe/cook?id=<recipe>&entry=<planned meal>&servings=<n>
// Without `entry` it is today's planned meal of the recipe, if there is one. Without `servings` it is
// that meal's servings, or else the recipe's.

import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { findMealToCook, getCookAmounts, getPantryAmount } from '@pantry/core/cooking'
import { formatMealTime } from '@pantry/core/mealPlan'
import { matchRecipeToInventory } from '@pantry/core/recipeMatching'
import { formatUnit } from '@pantry/core/units'
import { Button, Card, EmptyState, Screen, Text, TextField, colors, showSnackbar, spacing } from '@/ui'
import { capitalize, formatIngredient, plural, servingsFactor } from '@/features/plan'

export default function CookScreen() {
  const { id, entry, servings } = useLocalSearchParams<{ id: string; entry?: string; servings?: string }>()
  const recipe = usePantryStore((s) => s.recipes.find((r) => r.id === id))
  const inventory = usePantryStore((s) => s.inventory)

  // Matched against the pantry once, so the list does not shift while you type
  const [matchResult] = useState(() => (recipe ? matchRecipeToInventory(recipe, inventory) : null))
  // The planned meal this checks off, also looked up once
  const [planEntry] = useState(() => findMealToCook(usePantryStore.getState().mealPlan, id, entry))
  const cookedServings = Number(servings) || planEntry?.servings || recipe?.servings || 1
  const factor = recipe ? servingsFactor(recipe, cookedServings) : 1

  // Amount used per ingredient index, in the matched pantry item's unit
  const [usedAmounts, setUsedAmounts] = useState<Record<number, string>>(() =>
    recipe && matchResult ? getCookAmounts(recipe, matchResult, factor) : {}
  )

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
    const { consumeItem, markRecipeCooked, updateMealPlanEntry } = usePantryStore.getState()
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
    if (planEntry) updateMealPlanEntry(planEntry.id, { status: 'cooked' })
    router.back()
    const message = planEntry
      ? `Marked "${recipe.name}" as cooked for ${formatMealTime(planEntry.date, planEntry.slot)}`
      : `Marked "${recipe.name}" as cooked!`
    showSnackbar(message, {
      undo: () => {
        const { updateItem, updateRecipe } = usePantryStore.getState()
        for (const [itemId, quantity] of previousQuantities) {
          updateItem(itemId, { quantity, status: 'active', consumedAt: undefined })
        }
        updateRecipe(recipe.id, before)
        // Put the meal back on the plan
        if (planEntry) updateMealPlanEntry(planEntry.id, { status: 'planned' })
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
      {planEntry ? (
        <Text variant="body">
          {capitalize(formatMealTime(planEntry.date, planEntry.slot))}, {plural(cookedServings, 'serving')}
        </Text>
      ) : null}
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
