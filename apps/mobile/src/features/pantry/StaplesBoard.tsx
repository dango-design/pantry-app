// The body of the Staples panel: one gauge per staple, two across, showing how many
// days are left until it runs out at the usual pace or goes bad, whichever comes
// first (a clock marks the second). Tapping a gauge opens "Keep in stock".
// Ported from the web app's StaplesBoard.

import { useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { GAUGE_FULL_DAYS, type GaugeTone, type StapleGauge, type StaplesSummary } from '@pantry/core/pantryInsights'
import { Icon, Text, colors, spacing } from '@/ui'
import { TONE_FILL, TONE_TEXT } from './tones'
import { openStaple, plural } from './format'

const LABEL_COLOR: Record<GaugeTone, string> = {
  green: colors.textSecondary,
  orange: TONE_TEXT.orange,
  red: TONE_TEXT.red,
}

const STATUS_WORDS: Record<StapleGauge['stock']['status'], string> = { ok: 'stocked', low: 'low', out: 'out' }

// What a screen reader reads for one gauge: "Eggs, 2 days left, low"
function gaugeName(gauge: StapleGauge): string {
  const status = gauge.stock.status
  if (status === 'out') return `${gauge.name}, out`
  let amount = gauge.label
  if (gauge.goesBadFirst) {
    const days = gauge.daysLeft ?? 0
    if (gauge.label === 'expired') amount = 'expired'
    else amount = days === 0 ? 'goes bad today' : `goes bad in ${plural(days, 'day')}`
  } else if (gauge.daysLeft !== undefined) {
    const days = Math.floor(gauge.daysLeft + 1e-9)
    amount = days >= GAUGE_FULL_DAYS ? `${GAUGE_FULL_DAYS}+ days left` : `${plural(days, 'day')} left`
  }
  return `${gauge.name}, ${amount}, ${STATUS_WORDS[status]}`
}

export function StaplesBoard({ summary, initialCount = 12 }: { summary: StaplesSummary; initialCount?: number }) {
  const [showAll, setShowAll] = useState(false)

  if (summary.total === 0) {
    return (
      <Text tone="secondary" style={styles.empty}>
        No staples yet. Open an item and tap “Keep in stock” to track it here.
      </Text>
    )
  }

  const hasMore = summary.gauges.length > initialCount
  const visible = showAll || !hasMore ? summary.gauges : summary.gauges.slice(0, initialCount)
  const anyGoesBadFirst = visible.some((gauge) => gauge.goesBadFirst)

  return (
    <View>
      <View style={styles.grid}>
        {visible.map((gauge, index) => (
          <View key={gauge.stock.key} style={[styles.cell, index % 2 === 0 && styles.cellLeft]}>
            <Pressable
              onPress={() => openStaple(gauge.name)}
              accessibilityRole="button"
              accessibilityLabel={gaugeName(gauge)}
              android_ripple={{ color: colors.ripple }}
              style={({ pressed }) => [styles.gauge, pressed && Platform.OS === 'ios' && styles.pressed]}
            >
              <View style={styles.gaugeTop}>
                <Text numberOfLines={1} style={styles.gaugeName}>
                  {gauge.name}
                </Text>
                <View style={styles.gaugeLabel}>
                  {gauge.goesBadFirst ? <Icon name="time-outline" size={12} color={LABEL_COLOR[gauge.tone]} /> : null}
                  <Text variant="caption" style={{ color: LABEL_COLOR[gauge.tone], fontVariant: ['tabular-nums'] }}>
                    {gauge.label}
                  </Text>
                </View>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.max(0, Math.min(1, gauge.fill)) * 100}%`, backgroundColor: TONE_FILL[gauge.tone] },
                  ]}
                />
              </View>
            </Pressable>
          </View>
        ))}
      </View>
      {anyGoesBadFirst ? (
        <View style={styles.legend} importantForAccessibility="no-hide-descendants">
          <Icon name="time-outline" size={12} color={colors.textSecondary} />
          <Text variant="caption" tone="secondary">
            goes bad before it runs out
          </Text>
        </View>
      ) : null}
      {hasMore ? (
        <Pressable
          onPress={() => setShowAll(!showAll)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showAll }}
          android_ripple={{ color: colors.ripple }}
          style={styles.more}
        >
          <Text variant="bodyStrong">{showAll ? 'Show fewer' : `See all ${summary.total} staples`}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  empty: { paddingHorizontal: spacing[4], paddingVertical: spacing[4] },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '50%', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  cellLeft: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.divider },
  gauge: { minHeight: 52, justifyContent: 'center', paddingHorizontal: spacing[3], paddingVertical: spacing[2], gap: spacing[1.5] },
  pressed: { backgroundColor: colors.neutral[50] },
  gaugeTop: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  gaugeName: { flex: 1 },
  gaugeLabel: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  track: { height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.neutral[100] },
  fill: { height: '100%', borderRadius: 3 },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  more: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
})
