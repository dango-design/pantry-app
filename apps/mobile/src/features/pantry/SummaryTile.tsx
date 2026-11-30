// The summary tiles at the top of the Pantry tab: a label, a big number, and a
// status line or a small bar. Tapping a tile shows its list under the grid; tapping
// it again hides the list. TilePanel is the card that holds that list.

import type { ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { Text, cardShadow, colors, fontSize, fontWeight, radii, spacing } from '@/ui'
import { TONE_FILL, TONE_TEXT, type TileTone } from './tones'

export interface TileBarSegment {
  /** Share of the bar, in any unit: segments are scaled to their total */
  amount: number
  tone: TileTone
}

export interface SummaryTileProps {
  label: string
  value: string | number
  /** Smaller text right after the number: "/22" in "18/22" */
  valueSuffix?: string
  status?: { text: string; tone: TileTone }
  bar?: TileBarSegment[]
  selected?: boolean
  onPress?: () => void
}

export function SummaryTile({ label, value, valueSuffix, status, bar, selected = false, onPress }: SummaryTileProps) {
  const barTotal = bar?.reduce((sum, segment) => sum + segment.amount, 0) ?? 0
  return (
    <View style={[styles.tile, selected && styles.selected]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${label}: ${value}${valueSuffix ?? ''}${status ? `, ${status.text}` : ''}`}
        accessibilityHint={selected ? 'Hides the list' : 'Shows the list below'}
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [styles.inner, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <Text variant="caption" tone="secondary" style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.value}>
          {value}
          {valueSuffix ? <Text style={styles.suffix}>{valueSuffix}</Text> : null}
        </Text>
        {status ? (
          <Text variant="caption" style={{ color: TONE_TEXT[status.tone] }} numberOfLines={1}>
            {status.text}
          </Text>
        ) : null}
        {bar && barTotal > 0 ? (
          <View style={styles.bar}>
            {bar.map((segment, index) =>
              segment.amount > 0 ? (
                <View key={index} style={{ flex: segment.amount, backgroundColor: TONE_FILL[segment.tone] }} />
              ) : null
            )}
          </View>
        ) : null}
      </Pressable>
    </View>
  )
}

/** Two tiles across */
export function SummaryTileGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>
}

/** The card under the tiles that holds the selected tile's list */
export function TilePanel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <Text variant="subheading" style={styles.panelTitle} accessibilityRole="header">
          {title}
        </Text>
        {hint ? (
          <Text variant="caption" tone="secondary">
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...cardShadow,
  },
  selected: { borderColor: colors.primary, borderWidth: 2 },
  inner: { paddingHorizontal: spacing[3], paddingVertical: spacing[2.5], minHeight: 84, gap: 1 },
  pressed: { backgroundColor: colors.neutral[50] },
  label: { fontWeight: fontWeight.medium, color: colors.neutral[600] },
  value: { ...fontSize['2xl'], fontWeight: fontWeight.semibold, color: colors.text, fontVariant: ['tabular-nums'] },
  suffix: { ...fontSize.sm, fontWeight: fontWeight.medium, color: colors.textSecondary },
  bar: { flexDirection: 'row', height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: colors.neutral[100], marginTop: spacing[1.5] },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
    ...cardShadow,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  panelTitle: { flex: 1 },
})
