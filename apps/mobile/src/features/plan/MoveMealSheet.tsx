// Move a planned meal to another day or meal. Missed meals start from today.
// The web app also lets you drag a meal; on the phone this sheet is the only way.

import { useState } from 'react'
import { todayDateString } from '@pantry/core/dates'
import { formatMealTime } from '@pantry/core/mealPlan'
import type { MealPlanEntry, MealSlot, Recipe } from '@pantry/core'
import { BottomSheet, Button, Text, useLastValue } from '@/ui'
import { PlanSlotPicker } from './PlanSlotPicker'

export interface MoveMealSheetProps {
  /** The meal to move; null closes the sheet */
  entry: MealPlanEntry | null
  recipe: Recipe | undefined
  onClose: () => void
  onMove: (entry: MealPlanEntry, date: string, slot: MealSlot) => void
}

export function MoveMealSheet({ entry, recipe, onClose, onMove }: MoveMealSheetProps) {
  const shown = useLastValue(entry)
  const shownRecipe = useLastValue(recipe)
  return (
    <BottomSheet visible={entry !== null} onClose={onClose} title="Move meal">
      {shown && shownRecipe ? (
        <MoveForm key={shown.id} entry={shown} recipe={shownRecipe} onMove={onMove} />
      ) : null}
    </BottomSheet>
  )
}

function MoveForm({ entry, recipe, onMove }: { entry: MealPlanEntry; recipe: Recipe; onMove: MoveMealSheetProps['onMove'] }) {
  const [date, setDate] = useState(() => {
    const today = todayDateString()
    return entry.date >= today ? entry.date : today
  })
  const [slot, setSlot] = useState<MealSlot>(entry.slot)
  const unchanged = date === entry.date && slot === entry.slot

  return (
    <>
      <Text variant="body" tone="secondary">
        {recipe.name} · now {formatMealTime(entry.date, entry.slot)}
      </Text>
      <PlanSlotPicker date={date} slot={slot} onDateChange={setDate} onSlotChange={setSlot} ignoreEntryId={entry.id} />
      {/* In the body, not the sheet footer, because the picked day and meal are this form's state */}
      <Button
        title={unchanged ? 'Pick a new day or meal' : `Move to ${formatMealTime(date, slot)}`}
        icon="swap-horizontal-outline"
        onPress={() => onMove(entry, date, slot)}
        disabled={unchanged}
        fullWidth
      />
    </>
  )
}
