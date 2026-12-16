// One planned meal on the week plan: recipe name (tap to open it), time, status, how many items are
// missing, a servings stepper while it is planned, and a menu button. Like the web app's MealPlanEntryCard.

import { memo } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import type { MealPlanEntry, Recipe } from '@pantry/core'
import type { RecipeMatchResult } from '@pantry/core/recipeMatching'
import { IconButton, Stepper, Text, colors, radii, spacing } from '@/ui'
import { Meta } from './RecipeCard'
import { plural, totalMinutes } from './recipeFormat'

export interface MealEntryCardProps {
  entry: MealPlanEntry
  recipe: Recipe
  matchResult?: RecipeMatchResult
  onServingsChange: (entry: MealPlanEntry, servings: number) => void
  onOpenMenu: (entry: MealPlanEntry) => void
}

export const MealEntryCard = memo(function MealEntryCard({
  entry,
  recipe,
  matchResult,
  onServingsChange,
  onOpenMenu,
}: MealEntryCardProps) {
  const time = totalMinutes(recipe)
  const isPlanned = entry.status === 'planned'
  const isSkipped = entry.status === 'skipped'
  const missingCount = matchResult ? matchResult.missingIngredients.filter((m) => !m.ingredient.isOptional).length : 0

  return (
    <View style={[styles.card, isSkipped && styles.skipped]}>
      <View style={styles.top}>
        <View style={styles.nameClip}>
          <Pressable
            // A planned meal opens its recipe linked to this meal, so "I made this" there checks it off
            onPress={() =>
              router.push({ pathname: '/plan/recipe/[id]', params: { id: recipe.id, ...(isPlanned && { entry: entry.id }) } })
            }
            accessibilityRole="button"
            accessibilityLabel={`Open ${recipe.name}`}
            android_ripple={{ color: colors.ripple }}
            style={({ pressed }) => [styles.name, pressed && Platform.OS === 'ios' && styles.pressed]}
          >
            <Text
              variant="bodyStrong"
              numberOfLines={2}
              tone={isSkipped ? 'secondary' : 'default'}
              style={isSkipped ? styles.strike : undefined}
            >
              {recipe.name}
            </Text>
            <View style={styles.meta}>
              {time > 0 && <Meta icon="time-outline" label={`${time}m`} />}
              {entry.status === 'cooked' && <Meta icon="checkmark" label="Cooked" color={colors.success} />}
              {isSkipped && (
                <Text variant="caption" tone="secondary" style={styles.bold}>
                  Skipped
                </Text>
              )}
              {isPlanned && matchResult ? (
                missingCount === 0 ? (
                  <Text variant="caption" tone="success">
                    All in pantry
                  </Text>
                ) : (
                  <Text variant="caption" style={{ color: colors.warning }}>
                    Need {plural(missingCount, 'item')}
                  </Text>
                )
              ) : null}
            </View>
          </Pressable>
        </View>
        <IconButton icon="ellipsis-vertical" size={18} color={colors.textSecondary} accessibilityLabel={`Options for ${recipe.name}`} onPress={() => onOpenMenu(entry)} />
      </View>

      {isPlanned ? (
        <View style={styles.stepper}>
          <Stepper
            value={entry.servings}
            onChange={(n) => onServingsChange(entry, n)}
            min={1}
            max={20}
            label={`Servings of ${recipe.name}`}
            formatValue={(n) => plural(n, 'serving')}
          />
        </View>
      ) : (
        <Text variant="caption" tone="secondary" style={styles.servingsText}>
          {plural(entry.servings, 'serving')}
        </Text>
      )}
    </View>
  )
})

const styles = StyleSheet.create({
  card: { borderRadius: radii.xl, backgroundColor: colors.primarySoft, paddingVertical: spacing[1], paddingLeft: spacing[1] },
  skipped: { opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'flex-start' },
  nameClip: { flex: 1, borderRadius: radii.lg, overflow: 'hidden' },
  name: { paddingHorizontal: spacing[2], paddingVertical: spacing[2], gap: 2, minHeight: 48 },
  pressed: { backgroundColor: colors.primaryMuted },
  strike: { textDecorationLine: 'line-through' },
  bold: { fontWeight: '600' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing[2], rowGap: 2 },
  stepper: { paddingHorizontal: spacing[2], paddingBottom: spacing[1] },
  servingsText: { paddingHorizontal: spacing[2], paddingBottom: spacing[2] },
})
