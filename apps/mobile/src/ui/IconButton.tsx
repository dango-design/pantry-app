// A round icon-only button with a 48dp touch area, for headers and toolbars.

import { Platform, Pressable, StyleSheet } from 'react-native'
import { Icon, type IconName } from './Icon'
import { colors, touchTarget } from './theme'

export interface IconButtonProps {
  icon: IconName
  onPress: () => void
  /** Read by screen readers. Required, because there is no visible text. */
  accessibilityLabel: string
  color?: string
  size?: number
  disabled?: boolean
}

export function IconButton({ icon, onPress, accessibilityLabel, color = colors.text, size = 22, disabled }: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: colors.ripple, borderless: true, radius: touchTarget / 2 }}
      hitSlop={4}
      style={({ pressed }) => [styles.button, disabled && styles.disabled, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: touchTarget / 2,
  },
  disabled: { opacity: 0.4 },
  // iOS has no ripple, so dim on press there
  pressed: { opacity: 0.6 },
})
