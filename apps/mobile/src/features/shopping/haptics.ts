// Short vibrations for the shopping list. A failed vibration is never an error worth showing.

import * as Haptics from 'expo-haptics'

/** A firm tap when an item goes in the cart, a lighter one when it comes back out */
export function hapticToggle(checked: boolean): void {
  const run = checked ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium) : Haptics.selectionAsync()
  run.catch(() => {})
}

/** A light tap when something is added to the list */
export function hapticAdd(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
}

/** The "done" pattern, after items go into the pantry */
export function hapticSuccess(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
}
