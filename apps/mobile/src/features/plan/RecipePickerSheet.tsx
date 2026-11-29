// Pick a recipe for one day and meal. Recipes that use food expiring soon come first.
// Like the web app's RecipePickerSheet.

import { useMemo, useState } from 'react'
import { FlatList, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { router } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { countRequiredIngredients, matchAllRecipes, type RecipeMatchResult } from '@pantry/core/recipeMatching'
import { formatRelativeDay, getSlotLabel } from '@pantry/core/mealPlan'
import type { MealSlot, Recipe } from '@pantry/core'
import { BottomSheet, EmptyState, Icon, SearchField, Text, colors, spacing, useLastValue } from '@/ui'
import { IngredientRing } from './IngredientRing'
import { Meta } from './RecipeCard'
import { totalMinutes } from './recipeFormat'

export interface PickerTarget {
  date: string
  slot: MealSlot
}

export interface RecipePickerSheetProps {
  /** Where the picked recipe goes; null closes the sheet */
  target: PickerTarget | null
  onClose: () => void
  onPick: (recipe: Recipe, target: PickerTarget) => void
}

export function RecipePickerSheet({ target, onClose, onPick }: RecipePickerSheetProps) {
  const shown = useLastValue(target)
  const recipes = usePantryStore((s) => s.recipes)
  const inventory = usePantryStore((s) => s.inventory)
  const [query, setQuery] = useState('')
  const { height } = useWindowDimensions()

  const matched = useMemo(() => matchAllRecipes(recipes, inventory), [recipes, inventory])
  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return matched
    return matched.filter(
      (r) => r.recipe.name.toLowerCase().includes(q) || r.recipe.tags.some((t) => t.toLowerCase().includes(q))
    )
  }, [matched, query])

  const close = () => {
    setQuery('')
    onClose()
  }

  const title = shown ? `Add ${getSlotLabel(shown.slot).toLowerCase()} · ${formatRelativeDay(shown.date)}` : 'Add a recipe'

  return (
    <BottomSheet visible={target !== null} onClose={close} title={title} scroll={false}>
      {recipes.length === 0 ? (
        <EmptyState
          icon="restaurant-outline"
          title="No recipes yet"
          message="Add a recipe, then plan it here"
          action={{
            label: 'Add recipe',
            onPress: () => {
              close()
              router.push('/plan/recipe/edit')
            },
          }}
        />
      ) : (
        <>
          <SearchField value={query} onChangeText={setQuery} placeholder="Search recipes" />
          <Text variant="caption" tone="secondary">
            Recipes that use food expiring soon come first
          </Text>
          {/* A fixed height keeps the search box near the top of the screen, above the keyboard */}
          <FlatList
            data={results}
            keyExtractor={(r) => r.recipe.id}
            style={{ height: height * 0.55 }}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text variant="body" tone="secondary" align="center" style={styles.noMatch}>
                No matching recipes
              </Text>
            }
            renderItem={({ item }) => (
              <PickerRow
                result={item}
                onPress={() => {
                  if (!shown) return
                  setQuery('')
                  onPick(item.recipe, shown)
                }}
              />
            )}
          />
        </>
      )}
    </BottomSheet>
  )
}

function PickerRow({ result, onPress }: { result: RecipeMatchResult; onPress: () => void }) {
  const { recipe, expiringIngredientsUsed } = result
  const { have, total } = countRequiredIngredients(result)
  const time = totalMinutes(recipe)
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Add ${recipe.name}`}
      android_ripple={{ color: colors.ripple }}
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <View style={styles.rowText}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {recipe.name}
        </Text>
        <View style={styles.meta}>
          {time > 0 && <Meta icon="time-outline" label={`${time}m`} />}
          {recipe.cuisine ? (
            <Text variant="caption" tone="secondary">
              {recipe.cuisine}
            </Text>
          ) : null}
          {expiringIngredientsUsed > 0 && (
            <Meta icon="warning-outline" label={`Uses ${expiringIngredientsUsed} expiring`} color={colors.warning} />
          )}
        </View>
      </View>
      <IngredientRing have={have} total={total} size={36} />
      <Icon name="add" size={22} color={colors.primary} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[2],
  },
  pressed: { backgroundColor: colors.neutral[50] },
  rowText: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing[2], rowGap: 2 },
  noMatch: { paddingVertical: spacing[10] },
})
