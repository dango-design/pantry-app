// Day and meal choices for putting a recipe on the plan, from today on. Like the web app's PlanSlotPicker.
// Days are a sideways strip of chips with a dot per meal already planned that day.

import { useMemo, useRef, useState, type ComponentRef } from 'react'
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { usePantryStore } from '@pantry/data'
import { toLocalDateString } from '@pantry/core/dates'
import { MEAL_SLOTS } from '@pantry/core/mealPlan'
import type { MealSlot } from '@pantry/core'
import { Chip, Text, colors, radii, spacing } from '@/ui'

const MIN_DAYS = 14
const DAY_WIDTH = 60
const DAY_GAP = spacing[2]

export interface PlanSlotPickerProps {
  date: string
  slot: MealSlot
  onDateChange: (date: string) => void
  onSlotChange: (slot: MealSlot) => void
  /** The entry being moved, left out of the "Also planned" hint */
  ignoreEntryId?: string
}

export function PlanSlotPicker({ date, slot, onDateChange, onSlotChange, ignoreEntryId }: PlanSlotPickerProps) {
  const mealPlan = usePantryStore((s) => s.mealPlan)
  const recipes = usePantryStore((s) => s.recipes)
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const scrolled = useRef(false)

  // Two weeks from today, or enough to reach a week past the starting date
  const [days] = useState(() => {
    const today = new Date()
    const count = Math.max(MIN_DAYS, differenceInCalendarDays(parseISO(date), today) + 8)
    return Array.from({ length: count }, (_, i) => {
      const day = addDays(today, i)
      return {
        value: toLocalDateString(day),
        weekday: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : format(day, 'EEE'),
        label: format(day, 'MMM d'),
        spoken: format(day, 'EEEE, MMMM d'),
      }
    })
  })

  const { mealsPerDay, alreadyPlanned } = useMemo(() => {
    const others = mealPlan.filter((e) => e.id !== ignoreEntryId && e.status !== 'skipped')
    const perDay = new Map<string, number>()
    for (const e of others) perDay.set(e.date, (perDay.get(e.date) ?? 0) + 1)
    const names = others
      .filter((e) => e.date === date && e.slot === slot)
      .map((e) => recipes.find((r) => r.id === e.recipeId)?.name)
      .filter((name): name is string => !!name)
    return { mealsPerDay: perDay, alreadyPlanned: names }
  }, [mealPlan, recipes, ignoreEntryId, date, slot])

  // Center the starting day once the strip knows its width
  const centerStartingDay = (width: number) => {
    if (scrolled.current) return
    scrolled.current = true
    const index = days.findIndex((d) => d.value === date)
    if (index <= 0) return
    const x = index * (DAY_WIDTH + DAY_GAP) - (width - DAY_WIDTH) / 2
    scrollRef.current?.scrollTo({ x: Math.max(0, x), animated: false })
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.group}>
        <Text variant="bodyStrong">Day</Text>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onLayout={(event) => centerStartingDay(event.nativeEvent.layout.width)}
          contentContainerStyle={styles.strip}
          style={styles.stripOuter}
        >
          {days.map((d) => {
            const selected = d.value === date
            const meals = mealsPerDay.get(d.value) ?? 0
            return (
              <View key={d.value} style={styles.dayClip}>
                <Pressable
                  onPress={() => onDateChange(d.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${d.spoken}, ${meals} meal${meals !== 1 ? 's' : ''} planned`}
                  android_ripple={{ color: selected ? colors.rippleInverse : colors.ripple }}
                  style={({ pressed }) => [
                    styles.day,
                    selected ? styles.daySelected : styles.dayUnselected,
                    pressed && Platform.OS === 'ios' && styles.pressed,
                  ]}
                >
                  <Text variant="bodyStrong" style={{ color: selected ? colors.textInverse : colors.text }}>
                    {d.weekday}
                  </Text>
                  <Text variant="caption" style={{ color: selected ? colors.neutral[300] : colors.textSubtle }}>
                    {d.label}
                  </Text>
                  <View style={styles.dots}>
                    {Array.from({ length: Math.min(meals, 3) }, (_, i) => (
                      <View
                        key={i}
                        style={[styles.dot, { backgroundColor: selected ? colors.neutral[300] : colors.neutral[400] }]}
                      />
                    ))}
                  </View>
                </Pressable>
              </View>
            )
          })}
        </ScrollView>
      </View>

      <View style={styles.group}>
        <Text variant="bodyStrong">Meal</Text>
        <View style={styles.chips}>
          {MEAL_SLOTS.map((s) => (
            <Chip key={s.key} label={s.label} selected={slot === s.key} onPress={() => onSlotChange(s.key)} />
          ))}
        </View>
        {alreadyPlanned.length > 0 && (
          <Text variant="caption" tone="secondary">
            Also planned: {alreadyPlanned.join(', ')}
          </Text>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing[5] },
  group: { gap: spacing[2] },
  // Bleed to the sheet's edges so the strip scrolls under its padding
  stripOuter: { marginHorizontal: -spacing[4] },
  strip: { gap: DAY_GAP, paddingHorizontal: spacing[4] },
  dayClip: { borderRadius: radii.xl, overflow: 'hidden' },
  day: {
    width: DAY_WIDTH,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing[2],
    paddingBottom: spacing[1.5],
    borderRadius: radii.xl,
    borderWidth: 1,
  },
  daySelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayUnselected: { backgroundColor: colors.surface, borderColor: colors.neutral[300] },
  pressed: { opacity: 0.8 },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: 4, alignItems: 'center' },
  dot: { width: 4, height: 4, borderRadius: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
})
