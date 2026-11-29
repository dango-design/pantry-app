// A sheet with a − n + control and one button, for "Used some" and "Change amount".
// It has no text box, so nothing needs to stay above the keyboard.

import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { formatQuantity } from '@pantry/core/mealPlan'
import { roundQuantity } from '@pantry/core/units'
import type { QuantityUnit } from '@pantry/core'
import { BottomSheet, Button, Stepper, Text, spacing } from '@/ui'
import { stepFor } from './format'

interface AmountSheetProps {
  title: string
  message: string
  unit: QuantityUnit
  initial: number
  min: number
  max: number
  /** Text under the control for the chosen amount, e.g. "2 will remain" */
  describe?: (amount: number) => string
  /** Button text for the chosen amount */
  confirmLabel: (amount: number) => string
  onConfirm: (amount: number) => void
  onClose: () => void
}

// Mount it only while open, so it starts from `initial` each time
export function AmountSheet({ title, message, unit, initial, min, max, describe, confirmLabel, onConfirm, onClose }: AmountSheetProps) {
  const [amount, setAmount] = useState(initial)
  const step = stepFor(unit)

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={title}
      footer={<Button title={confirmLabel(amount)} size="lg" fullWidth disabled={amount < min || amount > max} onPress={() => onConfirm(amount)} />}
    >
      <Text tone="secondary">{message}</Text>
      <View style={styles.center}>
        <Stepper
          value={amount}
          onChange={(next) => setAmount(Math.min(max, Math.max(min, roundQuantity(next))))}
          min={min}
          max={max}
          step={step}
          label={title}
          formatValue={(value) => formatQuantity(value, unit)}
        />
        {describe ? <Text tone="secondary">{describe(amount)}</Text> : null}
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: spacing[2], paddingVertical: spacing[3] },
})
