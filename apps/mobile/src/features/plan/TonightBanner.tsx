// "Tonight: <recipe>" when today has a planned dinner. Tapping opens the recipe. Like the web app's TonightBanner.

import { useMemo } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { todayDateString } from '@pantry/core/dates'
import type { MealPlanEntry, Recipe } from '@pantry/core'
import { Icon, Text, colors, radii, spacing } from '@/ui'

export function TonightBanner() {
  const mealPlan = usePantryStore((s) => s.mealPlan)
  const recipes = usePantryStore((s) => s.recipes)
  const today = todayDateString()

  const dinners = useMemo(
    () =>
      mealPlan
        .filter((e) => e.date === today && e.slot === 'dinner' && e.status === 'planned')
        .map((entry) => ({ entry, recipe: recipes.find((r) => r.id === entry.recipeId) }))
        .filter((d): d is { entry: MealPlanEntry; recipe: Recipe } => d.recipe !== undefined),
    [mealPlan, recipes, today]
  )

  if (dinners.length === 0) return null
  const [{ entry, recipe }, ...others] = dinners

  return (
    <View style={styles.clip}>
      <Pressable
        // Linked to this meal, so "I made this" there checks it off
        onPress={() => router.push({ pathname: '/plan/recipe/[id]', params: { id: recipe.id, entry: entry.id } })}
        accessibilityRole="button"
        accessibilityLabel={`Tonight: ${recipe.name}${others.length > 0 ? `, and ${others.length} more` : ''}`}
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [styles.banner, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <Icon name="restaurant-outline" size={18} color={colors.primary} />
        <Text variant="body" numberOfLines={1} style={styles.text}>
          <Text variant="bodyStrong">Tonight:</Text> {recipe.name}
          {others.length > 0 ? <Text tone="secondary"> +{others.length} more</Text> : null}
        </Text>
        <Icon name="chevron-forward" size={18} color={colors.textSubtle} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  clip: { borderRadius: radii.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.primaryMuted },
  banner: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    backgroundColor: colors.primarySoft,
  },
  pressed: { backgroundColor: colors.primaryMuted },
  text: { flex: 1 },
})
