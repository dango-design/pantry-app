// A short message at the bottom of the screen, with an optional button (usually Undo).
// Show one with showSnackbar() from ./snackbarStore. Render <Snackbar /> once per screen where it stays
// in place while the content scrolls: as the last child of a View with flex: 1 that holds the
// Screen, or as the last child of a Screen with scroll={false} (it then sits above the footer).
// Only the screen in front shows it, so a message does not appear on another tab.

import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { Text } from './Text'
import { hideSnackbar, useSnackbarMessage } from './snackbarStore'
import { colors, radii, spacing, touchTarget } from './theme'

export interface SnackbarProps {
  /** Extra space under the message, for example the height of a footer bar or a FAB */
  bottomOffset?: number
}

export function Snackbar({ bottomOffset = 0 }: SnackbarProps) {
  const snackbar = useSnackbarMessage()
  const opacity = useRef(new Animated.Value(0)).current
  const [focused, setFocused] = useState(false)

  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      return () => setFocused(false)
    }, [])
  )

  const visible = focused && snackbar !== null
  useEffect(() => {
    if (!visible) return
    opacity.setValue(0)
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start()
  }, [visible, snackbar?.id, opacity])

  if (!visible) return null
  const { action } = snackbar

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: spacing[4] + bottomOffset, opacity }]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.bar}>
        <Text variant="body" tone="inverse" style={styles.message} numberOfLines={3}>
          {snackbar.message}
        </Text>
        {action ? (
          <Pressable
            onPress={() => {
              action.onPress()
              hideSnackbar(snackbar.id)
            }}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            android_ripple={{ color: colors.rippleInverse, borderless: true }}
            hitSlop={8}
            style={styles.action}
          >
            <Text variant="bodyStrong" style={styles.actionText}>
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: spacing[4], right: spacing[4] },
  bar: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingLeft: spacing[4],
    paddingRight: spacing[2],
    paddingVertical: spacing[2],
    borderRadius: radii.lg,
    backgroundColor: colors.neutral[800],
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  message: { flex: 1 },
  action: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing[3] },
  actionText: { color: colors.primaryMuted },
})
