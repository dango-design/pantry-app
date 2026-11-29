// Minus and plus buttons around a list item's quantity, in steps of 1, like the web app's
// QuantityStepper. The quantity never goes below 1: removing a row is the menu's job.
// With no quantity set (meaning "one"), only the plus button shows.

import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { formatQuantity } from '@pantry/core/mealPlan'
import { roundQuantity } from '@pantry/core/units'
import type { QuantityUnit } from '@pantry/core'
import { Icon, Text, colors, fontSize, fontWeight, spacing } from '@/ui'

interface QuantityStepperProps {
  /** The item's name, for screen readers */
  name: string
  quantity?: number
  unit?: QuantityUnit
  onChange: (quantity: number) => void
}

export function QuantityStepper({ name, quantity, unit, onChange }: QuantityStepperProps) {
  return (
    <View style={styles.row} accessibilityRole="none">
      {quantity !== undefined && (
        <>
          <StepButton
            icon="remove"
            label={`Decrease quantity of ${name}`}
            disabled={quantity <= 1}
            onPress={() => onChange(Math.max(1, roundQuantity(quantity - 1)))}
          />
          <Text style={styles.value} numberOfLines={1}>
            {unit ? formatQuantity(quantity, unit) : String(quantity)}
          </Text>
        </>
      )}
      <StepButton
        icon="add"
        label={`Increase quantity of ${name}`}
        onPress={() => onChange(roundQuantity((quantity ?? 1) + 1))}
      />
    </View>
  )
}

function StepButton({
  icon,
  label,
  disabled = false,
  onPress,
}: {
  icon: 'add' | 'remove'
  label: string
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      android_ripple={{ color: colors.ripple, borderless: true, radius: 22 }}
      // 44 wide and as tall as the row; the circle drawn inside is smaller
      style={({ pressed }) => [styles.button, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <View style={[styles.circle, disabled && styles.circleDisabled]}>
        <Icon name={icon} size={18} color={disabled ? colors.neutral[300] : colors.neutral[600]} />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleDisabled: { borderColor: colors.neutral[100] },
  pressed: { opacity: 0.6 },
  value: {
    minWidth: 24,
    maxWidth: 72,
    paddingHorizontal: spacing[0.5],
    textAlign: 'center',
    ...fontSize.sm,
    fontWeight: fontWeight.medium,
    fontVariant: ['tabular-nums'],
  },
})
