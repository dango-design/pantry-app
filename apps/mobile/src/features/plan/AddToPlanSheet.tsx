// Plan a recipe from its page: pick a day, a meal and servings. Like the web app's AddToPlanSheet.

import { useState } from 'react'
import { View, StyleSheet } from 'react-native'
import { usePantryStore } from '@pantry/data'
import { todayDateString } from '@pantry/core/dates'
import { getDefaultServings, getDefaultSlot } from '@pantry/core/mealPlan'
import type { MealPlanEntry, MealSlot, Recipe } from '@pantry/core'
import { BottomSheet, Button, Stepper, Text, spacing } from '@/ui'
import { PlanSlotPicker } from './PlanSlotPicker'
import { plural } from './recipeFormat'

export interface AddToPlanSheetProps {
  visible: boolean
  recipe: Recipe
  onClose: () => void
  onAdded: (entry: MealPlanEntry) => void
}

export function AddToPlanSheet({ visible, recipe, onClose, onAdded }: AddToPlanSheetProps) {
  const addMealPlanEntry = usePantryStore((s) => s.addMealPlanEntry)
  const [date, setDate] = useState(todayDateString)
  const [slot, setSlot] = useState<MealSlot>(() => getDefaultSlot(recipe))
  const [servings, setServings] = useState(() => getDefaultServings(recipe))

  const handleAdd = () => {
    const entry = addMealPlanEntry({ date, slot, recipeId: recipe.id, servings, status: 'planned' })
    onAdded(entry)
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Add to meal plan"
      footer={<Button title="Add to plan" icon="calendar-outline" onPress={handleAdd} fullWidth />}
    >
      <Text variant="body" tone="secondary">
        {recipe.name}
      </Text>
      <PlanSlotPicker date={date} slot={slot} onDateChange={setDate} onSlotChange={setSlot} />
      <View style={styles.group}>
        <Text variant="bodyStrong">Servings</Text>
        <Stepper value={servings} onChange={setServings} min={1} max={20} label="Servings" formatValue={(n) => plural(n, 'serving')} />
        {recipe.servings && servings !== recipe.servings ? (
          <Text variant="caption" tone="secondary">
            Recipe makes {recipe.servings}. Shopping amounts scale to {servings}.
          </Text>
        ) : null}
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing[2], marginTop: spacing[2] },
})
