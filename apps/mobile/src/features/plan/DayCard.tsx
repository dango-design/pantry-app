// One day of the week plan: the day's name and date, then breakfast, lunch and dinner with their meals
// and an Add button. Past days only show what was planned. Like a day card on the web Plan page.

import { memo } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { format, parseISO } from 'date-fns'
import { MEAL_SLOTS } from '@pantry/core/mealPlan'
import type { MealPlanEntry, MealSlot, Recipe } from '@pantry/core'
import type { RecipeMatchResult } from '@pantry/core/recipeMatching'
import { Badge, Icon, Text, cardShadow, colors, radii, spacing } from '@/ui'
import { MealEntryCard } from './MealEntryCard'

export interface DayCardProps {
  date: string
  today: string
  entries: MealPlanEntry[]
  recipesById: Map<string, Recipe>
  matchByRecipeId: Map<string, RecipeMatchResult>
  onAdd: (date: string, slot: MealSlot) => void
  onServingsChange: (entry: MealPlanEntry, servings: number) => void
  onOpenMenu: (entry: MealPlanEntry) => void
}

export const DayCard = memo(function DayCard({
  date,
  today,
  entries,
  recipesById,
  matchByRecipeId,
  onAdd,
  onServingsChange,
  onOpenMenu,
}: DayCardProps) {
  const isPast = date < today
  const isToday = date === today
  const day = parseISO(date)
  const weekday = format(day, 'EEEE')

  return (
    <View style={[styles.card, isToday && styles.today]} accessibilityLabel={format(day, 'EEEE, MMMM d')}>
      <View style={styles.header}>
        <Text variant="subheading" tone={isPast ? 'subtle' : 'default'} accessibilityRole="header">
          {weekday}
        </Text>
        <Text variant="body" tone={isPast ? 'subtle' : 'secondary'}>
          {format(day, 'MMM d')}
        </Text>
        {isToday && <Badge label="Today" tone="primary" />}
        {isPast && entries.length === 0 && (
          <Text variant="caption" tone="subtle" style={styles.nothing}>
            Nothing planned
          </Text>
        )}
      </View>

      {(!isPast || entries.length > 0) &&
        MEAL_SLOTS.map(({ key: slot, label }, index) => {
          const slotEntries = entries.filter((e) => e.slot === slot)
          // Past days are read-only and only show what was planned
          if (isPast && slotEntries.length === 0) return null
          return (
            <View key={slot} style={[styles.slot, index > 0 && styles.slotDivider]}>
              <Text variant="caption" tone="secondary" style={[styles.slotLabel, slotEntries.length > 0 && styles.slotLabelWithMeal]}>
                {label}
              </Text>
              <View style={styles.slotBody}>
                {slotEntries.map((entry) => {
                  const recipe = recipesById.get(entry.recipeId)
                  if (!recipe) return null
                  return (
                    <MealEntryCard
                      key={entry.id}
                      entry={entry}
                      recipe={recipe}
                      matchResult={matchByRecipeId.get(recipe.id)}
                      onServingsChange={onServingsChange}
                      onOpenMenu={onOpenMenu}
                    />
                  )
                })}
                {!isPast && (
                  <View style={styles.addClip}>
                    <Pressable
                      onPress={() => onAdd(date, slot)}
                      accessibilityRole="button"
                      accessibilityLabel={`Add ${slotEntries.length > 0 ? 'another ' : ''}${label.toLowerCase()} on ${weekday}`}
                      android_ripple={{ color: colors.ripple }}
                      style={({ pressed }) => [styles.add, pressed && Platform.OS === 'ios' && styles.pressed]}
                    >
                      <Icon name="add" size={16} color={colors.textSecondary} />
                      <Text variant="body" tone="secondary">
                        Add
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            </View>
          )
        })}
    </View>
  )
})

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing[3],
    paddingBottom: spacing[1],
    ...cardShadow,
  },
  today: { borderWidth: 1.5, borderColor: colors.neutral[400] },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 44, paddingTop: spacing[1] },
  nothing: { marginLeft: 'auto' },
  slot: { flexDirection: 'row', gap: spacing[2], paddingVertical: spacing[2] },
  slotDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  slotLabel: { width: 68, paddingTop: 12, fontWeight: '500' },
  slotLabelWithMeal: { paddingTop: 14 },
  slotBody: { flex: 1, gap: spacing[2] },
  addClip: { borderRadius: radii.xl, overflow: 'hidden' },
  add: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1],
    borderRadius: radii.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.neutral[300],
  },
  pressed: { backgroundColor: colors.primarySoft },
})
