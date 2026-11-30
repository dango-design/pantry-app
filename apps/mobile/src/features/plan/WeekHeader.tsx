// The week switcher at the top of the plan, and the "Shop for the week" button under it.

import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native'
import { Chip, Icon, IconButton, Text, cardShadow, colors, radii, spacing } from '@/ui'

export interface WeekSwitcherProps {
  title: string
  range: string
  isCurrentWeek: boolean
  onPrevious: () => void
  onNext: () => void
  onThisWeek: () => void
}

export function WeekSwitcher({ title, range, isCurrentWeek, onPrevious, onNext, onThisWeek }: WeekSwitcherProps) {
  // What a screen reader says after a week change. For weeks further off than last or next week,
  // the title is the date range, so it is said once.
  const spoken = title === range ? title : `${title}, ${range}`
  const lastSpoken = useRef(spoken)

  // iOS only: asks VoiceOver to read the new week out when it changes, because iOS ignores
  // accessibilityLiveRegion. The week shown when the screen first loads is not announced.
  // Android must not run this: TalkBack already reads the title out and would say it twice.
  useEffect(() => {
    if (spoken === lastSpoken.current) return
    lastSpoken.current = spoken
    if (Platform.OS !== 'ios') return
    // queue: wait for current speech, such as the button that was pressed
    AccessibilityInfo.announceForAccessibilityWithOptions(spoken, { queue: true })
  }, [spoken])

  return (
    <View style={styles.switcherWrap}>
      <View style={styles.switcher}>
        <IconButton icon="chevron-back" accessibilityLabel="Previous week" onPress={onPrevious} color={colors.neutral[600]} />
        {/* The live region is for Android. The effect above covers iOS. */}
        <Text variant="body" align="center" numberOfLines={1} style={styles.title} accessibilityLiveRegion="polite">
          <Text variant="bodyStrong">{title}</Text>
          <Text tone="secondary"> · {range}</Text>
        </Text>
        <IconButton icon="chevron-forward" accessibilityLabel="Next week" onPress={onNext} color={colors.neutral[600]} />
      </View>
      {!isCurrentWeek && (
        <View style={styles.thisWeek}>
          <Chip label="Back to this week" icon="return-up-back-outline" onPress={onThisWeek} />
        </View>
      )}
    </View>
  )
}

export interface ShopButtonProps {
  title: string
  summary: string
  disabled: boolean
  onPress: () => void
}

export function ShopButton({ title, summary, disabled, onPress }: ShopButtonProps) {
  const fg = disabled ? colors.textSecondary : colors.textInverse
  return (
    <View style={[styles.shopClip, !disabled && cardShadow]}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        accessibilityLabel={`${title}. ${summary}`}
        android_ripple={{ color: colors.rippleInverse }}
        style={({ pressed }) => [
          styles.shop,
          { backgroundColor: disabled ? colors.neutral[200] : colors.primary },
          pressed && Platform.OS === 'ios' && styles.pressed,
        ]}
      >
        <View style={[styles.shopIcon, { backgroundColor: disabled ? colors.neutral[100] : 'rgba(255,255,255,0.2)' }]}>
          <Icon name="cart-outline" size={20} color={fg} />
        </View>
        <View style={styles.shopText}>
          <Text variant="bodyStrong" style={{ color: fg }}>
            {title}
          </Text>
          <Text variant="caption" style={{ color: fg, opacity: 0.85 }}>
            {summary}
          </Text>
        </View>
        {!disabled && <Icon name="chevron-forward" size={20} color={fg} />}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  switcherWrap: { gap: spacing[2] },
  switcher: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  title: { flex: 1 },
  thisWeek: { alignItems: 'center' },
  shopClip: { borderRadius: radii.xl, overflow: 'hidden' },
  shop: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[3] },
  pressed: { opacity: 0.85 },
  shopIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  shopText: { flex: 1, gap: 2 },
})
