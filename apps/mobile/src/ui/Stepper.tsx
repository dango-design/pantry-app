// A − n + control for small whole numbers (servings, people, item counts).

import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { Icon } from './Icon'
import { Text } from './Text'
import { colors, fontSize, fontWeight, spacing, touchTarget } from './theme'

export interface StepperProps {
  value: number
  onChange: (next: number) => void
  min?: number
  max?: number
  step?: number
  /** What is being counted, for screen readers ("people", "servings") */
  label: string
  /** Shown instead of the number, such as "2 cups" */
  formatValue?: (value: number) => string
  disabled?: boolean
}

export function Stepper({ value, onChange, min = 0, max = 99, step = 1, label, formatValue, disabled = false }: StepperProps) {
  const canDecrease = !disabled && value - step >= min
  const canIncrease = !disabled && value + step <= max
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: formatValue?.(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment' && canIncrease) onChange(value + step)
        if (event.nativeEvent.actionName === 'decrement' && canDecrease) onChange(value - step)
      }}
    >
      <StepButton icon="remove" enabled={canDecrease} onPress={() => onChange(value - step)} />
      <Text style={styles.value}>{formatValue ? formatValue(value) : String(value)}</Text>
      <StepButton icon="add" enabled={canIncrease} onPress={() => onChange(value + step)} />
    </View>
  )
}

function StepButton({ icon, enabled, onPress }: { icon: 'add' | 'remove'; enabled: boolean; onPress: () => void }) {
  return (
    <View style={styles.buttonClip}>
      <Pressable
        onPress={onPress}
        disabled={!enabled}
        android_ripple={{ color: colors.ripple }}
        importantForAccessibility="no"
        // 40 wide; the touch area reaches 48
        hitSlop={4}
        style={({ pressed }) => [styles.button, !enabled && styles.disabled, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <Icon name={icon} size={20} color={colors.text} />
      </Pressable>
    </View>
  )
}

const BUTTON = 40

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: touchTarget },
  buttonClip: { borderRadius: BUTTON / 2, overflow: 'hidden' },
  button: {
    width: BUTTON,
    height: BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.neutral[100],
  },
  disabled: { opacity: 0.4 },
  pressed: { backgroundColor: colors.neutral[200] },
  value: { minWidth: 28, textAlign: 'center', ...fontSize.lg, fontWeight: fontWeight.semibold, fontVariant: ['tabular-nums'] },
})
