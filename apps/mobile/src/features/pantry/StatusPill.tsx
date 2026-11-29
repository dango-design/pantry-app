// A small rounded label: a row's freshness ("3 wk") or a group's status ("4 soon").

import { StyleSheet, View } from 'react-native'
import type { PillTone } from '@pantry/core/pantryOverview'
import { Text, radii, spacing } from '@/ui'
import { PILL_COLORS } from './tones'

export function StatusPill({ tone, text }: { tone: PillTone; text: string }) {
  const look = PILL_COLORS[tone]
  return (
    <View style={[styles.pill, { backgroundColor: look.background }]}>
      <Text variant="caption" style={[styles.text, { color: look.text }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: { borderRadius: radii.full, paddingHorizontal: spacing[2], paddingVertical: 2 },
  text: { fontWeight: '600', fontVariant: ['tabular-nums'] },
})
