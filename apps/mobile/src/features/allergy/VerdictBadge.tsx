// A verdict as a rounded label with a shield icon and words, such as "Not safe". Port of the web's VerdictBadge.

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons'
import { StyleSheet, View } from 'react-native'
import { VERDICT_LABEL } from '@pantry/core/allergy/display'
import type { Verdict } from '@pantry/core/allergy/types'
import { Text, fontSize, fontWeight, radii, spacing } from '@/ui'
import { VERDICT_COLORS, VERDICT_ICON } from './verdictStyle'

export interface VerdictBadgeProps {
  verdict: Verdict
  /** Words to show. Defaults to the verdict's own words, such as "Not safe". */
  label?: string
  size?: 'sm' | 'md' | 'lg'
}

const SIZES = {
  sm: { icon: 14, text: fontSize.xs, padH: spacing[2], padV: spacing[0.5] },
  md: { icon: 16, text: fontSize.sm, padH: spacing[2.5], padV: spacing[1] },
  lg: { icon: 20, text: fontSize.base, padH: spacing[3], padV: spacing[1.5] },
} as const

export function VerdictBadge({ verdict, label, size = 'md' }: VerdictBadgeProps) {
  const look = VERDICT_COLORS[verdict]
  const s = SIZES[size]
  const text = label ?? VERDICT_LABEL[verdict]
  return (
    <View
      accessible
      accessibilityLabel={text}
      style={[
        styles.badge,
        { backgroundColor: look.background, borderColor: look.border, paddingHorizontal: s.padH, paddingVertical: s.padV },
      ]}
    >
      <MaterialCommunityIcons name={VERDICT_ICON[verdict]} size={s.icon} color={look.text} />
      <Text style={[s.text, styles.text, { color: look.text }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing[1],
    borderWidth: 1,
    borderRadius: radii.full,
    maxWidth: '100%',
  },
  text: { fontWeight: fontWeight.semibold, flexShrink: 1 },
})
