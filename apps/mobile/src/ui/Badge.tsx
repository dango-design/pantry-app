// A small rounded label for counts and status ("3", "Expires soon"), in the web app's badge colors.

import { StyleSheet, View } from 'react-native'
import { Text } from './Text'
import { colors, radii, spacing } from './theme'

export type BadgeTone = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'primary'

export interface BadgeProps {
  label: string
  tone?: BadgeTone
  size?: 'sm' | 'md'
}

const toneStyle: Record<BadgeTone, { background: string; text: string }> = {
  default: { background: colors.neutral[100], text: colors.neutral[700] },
  success: { background: colors.successSoft, text: colors.success },
  warning: { background: colors.warningSoft, text: colors.warning },
  danger: { background: colors.dangerSoft, text: colors.dangerText },
  info: { background: colors.infoSoft, text: colors.info },
  primary: { background: colors.primary, text: colors.textInverse },
}

export function Badge({ label, tone = 'default', size = 'sm' }: BadgeProps) {
  const look = toneStyle[tone]
  return (
    <View style={[styles.badge, size === 'md' && styles.md, { backgroundColor: look.background }]}>
      <Text variant={size === 'md' ? 'bodyStrong' : 'caption'} style={[styles.text, { color: look.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radii.full,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[0.5],
  },
  md: { paddingHorizontal: spacing[2.5], paddingVertical: spacing[1] },
  text: { fontWeight: '500' },
})
