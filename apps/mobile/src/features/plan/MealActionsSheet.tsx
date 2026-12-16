// The options for one planned meal, from its menu button: cooked or back to planned, move to the next
// day, move to another day, skip, remove. The same choices as the web app's card menu.

import { formatRelativeDayInline, getNextPlanDay } from '@pantry/core/mealPlan'
import type { MealPlanEntry, MealPlanStatus, Recipe } from '@pantry/core'
import { ActionSheet, useLastValue, type ActionSheetAction } from '@/ui'

export interface MealActionsSheetProps {
  entry: MealPlanEntry | null
  recipe: Recipe | undefined
  onClose: () => void
  /** Open the cook screen for this meal */
  onCook: (entry: MealPlanEntry) => void
  onStatusChange: (entry: MealPlanEntry, status: MealPlanStatus) => void
  onMoveToDate: (entry: MealPlanEntry, date: string) => void
  onOpenMove: (entry: MealPlanEntry) => void
  onRemove: (entry: MealPlanEntry) => void
}

export function MealActionsSheet({
  entry,
  recipe,
  onClose,
  onCook,
  onStatusChange,
  onMoveToDate,
  onOpenMove,
  onRemove,
}: MealActionsSheetProps) {
  const shown = useLastValue(entry)
  const shownRecipe = useLastValue(recipe)

  const actions: ActionSheetAction[] = []
  if (shown) {
    const isPlanned = shown.status === 'planned'
    // Cooked meals stay where they were eaten
    const canMove = shown.status !== 'cooked'
    const nextDay = getNextPlanDay(shown.date)
    const nextDayName = formatRelativeDayInline(nextDay)
    const nextDayLabel = /^(today|tomorrow)$/.test(nextDayName) ? `Move to ${nextDayName}` : 'Move to next day'

    actions.push(
      isPlanned
        ? // Goes through the cook screen, so the pantry gets deducted
          { label: 'Mark as cooked…', icon: 'checkmark-circle-outline', onPress: () => onCook(shown) }
        : { label: 'Back to planned', icon: 'refresh-outline', onPress: () => onStatusChange(shown, 'planned') }
    )
    if (canMove) {
      actions.push(
        { label: nextDayLabel, icon: 'arrow-forward-outline', onPress: () => onMoveToDate(shown, nextDay) },
        { label: 'Move to…', icon: 'calendar-outline', onPress: () => onOpenMove(shown) }
      )
    }
    if (isPlanned) actions.push({ label: 'Skip', icon: 'play-skip-forward-outline', onPress: () => onStatusChange(shown, 'skipped') })
    actions.push({ label: 'Remove', icon: 'trash-outline', onPress: () => onRemove(shown), danger: true })
  }

  return <ActionSheet visible={entry !== null} onClose={onClose} title={shownRecipe?.name ?? 'Meal'} actions={actions} />
}
