// A white rounded box with a thin border, like the web app's Card. Pass onPress to make the whole card tappable.

import type { ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { cardShadow, colors, radii, spacing } from './theme'

export interface CardProps {
  children: ReactNode
  /** Inner padding of 16. Turn off for cards that hold full-width rows. Default true. */
  padded?: boolean
  onPress?: () => void
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
}

export function Card({ children, padded = true, onPress, accessibilityLabel, style }: CardProps) {
  if (!onPress) {
    return <View style={[styles.card, padded && styles.padded, style]}>{children}</View>
  }
  return (
    <View style={[styles.card, style]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [padded && styles.padded, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        {children}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
    ...cardShadow,
  },
  padded: { padding: spacing[4] },
  pressed: { backgroundColor: colors.neutral[50] },
})
