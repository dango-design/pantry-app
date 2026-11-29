// The round charcoal "add" button that floats at the bottom right of a screen. Pass a label for a wider button with text.

import { useContext } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { BottomTabBarHeightContext } from 'expo-router/js-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { colors, fontWeight, spacing } from './theme'

export interface FABProps {
  onPress: () => void
  /** Read by screen readers */
  accessibilityLabel: string
  icon?: IconName
  /** Text next to the icon */
  label?: string
}

const SIZE = 56

export function FAB({ onPress, accessibilityLabel, icon = 'add', label }: FABProps) {
  const insets = useSafeAreaInsets()
  // Inside a tab, the tab bar already sits above the system navigation bar
  const insideTabs = useContext(BottomTabBarHeightContext) !== undefined
  const bottom = spacing[4] + (insideTabs ? 0 : insets.bottom)

  return (
    <View style={[styles.wrapper, { bottom }, label ? styles.extended : null]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        android_ripple={{ color: colors.rippleInverse }}
        style={({ pressed }) => [styles.button, label ? styles.buttonExtended : null, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <Icon name={icon} size={26} color={colors.textInverse} />
        {label ? <Text style={styles.label}>{label}</Text> : null}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: spacing[4],
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.primary,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  extended: { width: undefined },
  button: {
    height: SIZE,
    minWidth: SIZE,
    borderRadius: SIZE / 2,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
  },
  buttonExtended: { paddingLeft: spacing[4], paddingRight: spacing[5] },
  pressed: { opacity: 0.85 },
  label: { color: colors.textInverse, fontWeight: fontWeight.semibold, fontSize: 15 },
})
