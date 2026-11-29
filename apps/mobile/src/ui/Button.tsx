// The app's button: primary (charcoal), secondary (soft gray), ghost (no fill) or danger (red), with a loading state.

import { ActivityIndicator, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { colors, fontSize, fontWeight, radii, spacing, touchTarget } from './theme'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export interface ButtonProps {
  title: string
  onPress: () => void
  variant?: ButtonVariant
  /** sm is 40 high (inside rows and cards; the touch area still reaches 48), md and lg are 48 and 56 */
  size?: 'sm' | 'md' | 'lg'
  /** Shows a spinner and ignores presses */
  loading?: boolean
  disabled?: boolean
  /** An Ionicons name shown before the title */
  icon?: IconName
  /** Stretch to the width of the parent */
  fullWidth?: boolean
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
}

const variantStyle = {
  primary: { background: colors.primary, text: colors.textInverse, border: colors.primary, ripple: colors.rippleInverse },
  secondary: { background: colors.primarySoft, text: colors.primary, border: colors.primaryMuted, ripple: colors.ripple },
  ghost: { background: 'transparent', text: colors.text, border: 'transparent', ripple: colors.ripple },
  danger: { background: colors.danger, text: colors.textInverse, border: colors.danger, ripple: colors.rippleInverse },
} as const

const heights = { sm: 40, md: touchTarget, lg: 56 } as const

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  fullWidth = false,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const look = variantStyle[variant]
  const inactive = disabled || loading
  const textSize = size === 'lg' ? fontSize.base : fontSize.sm

  return (
    <View style={[styles.wrapper, fullWidth && styles.fullWidth, inactive && styles.inactive, style]}>
      <Pressable
        onPress={onPress}
        disabled={inactive}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled: inactive, busy: loading }}
        android_ripple={{ color: look.ripple }}
        hitSlop={size === 'sm' ? 4 : 0}
        style={({ pressed }) => [
          styles.button,
          { height: heights[size], backgroundColor: look.background, borderColor: look.border },
          size === 'sm' && styles.small,
          pressed && Platform.OS === 'ios' && styles.pressed,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={look.text} />
        ) : (
          icon && <Icon name={icon} size={size === 'lg' ? 20 : 18} color={look.text} />
        )}
        <Text style={[styles.label, textSize, { color: look.text }]} numberOfLines={1}>
          {title}
        </Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  // The ripple is clipped to the rounded corners by this wrapper
  wrapper: { borderRadius: radii.lg, overflow: 'hidden', alignSelf: 'flex-start' },
  fullWidth: { alignSelf: 'stretch' },
  inactive: { opacity: 0.5 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    borderWidth: 1,
    borderRadius: radii.lg,
  },
  small: { paddingHorizontal: spacing[3] },
  pressed: { opacity: 0.8 },
  label: { fontWeight: fontWeight.medium },
})
