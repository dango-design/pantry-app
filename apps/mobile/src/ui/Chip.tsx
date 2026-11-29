// A pill-shaped toggle for filters and choices. Selected chips are filled charcoal, like the web app.

import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { colors, radii, spacing } from './theme'

export interface ChipProps {
  label: string
  selected?: boolean
  onPress?: () => void
  /** An Ionicons name before the label */
  icon?: IconName
  /** A small color dot before the label, such as a food category color */
  dotColor?: string
  disabled?: boolean
}

export function Chip({ label, selected = false, onPress, icon, dotColor, disabled = false }: ChipProps) {
  const textColor = selected ? colors.textInverse : colors.text
  return (
    <View style={[styles.wrapper, disabled && styles.disabled]}>
      <Pressable
        onPress={onPress}
        disabled={disabled || !onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityState={{ selected, disabled }}
        android_ripple={{ color: selected ? colors.rippleInverse : colors.ripple }}
        // 36 high; the touch area reaches 48
        hitSlop={6}
        style={({ pressed }) => [
          styles.chip,
          selected ? styles.selected : styles.unselected,
          pressed && Platform.OS === 'ios' && styles.pressed,
        ]}
      >
        {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
        {icon ? <Icon name={icon} size={16} color={textColor} /> : null}
        <Text variant="bodyStrong" style={{ color: textColor }} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { borderRadius: radii.full, overflow: 'hidden' },
  chip: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1.5],
    paddingHorizontal: spacing[3],
    borderRadius: radii.full,
    borderWidth: 1,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  unselected: { backgroundColor: colors.surface, borderColor: colors.border },
  dot: { width: 10, height: 10, borderRadius: 5 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
})
