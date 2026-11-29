// A group under "Everything": a header with the group's name, how many products it
// holds, and whether any need attention. Closed by default; tapping the header opens
// it. GroupChips shows a group as small name chips (used for oils, spices & sauces).

import type { ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import type { StockInfo } from '@pantry/core/stock'
import { daysLeft, USE_SOON_DAYS, type GroupStatus } from '@pantry/core/pantryOverview'
import { Icon, Text, cardShadow, colors, radii, spacing } from '@/ui'
import { StatusPill } from './StatusPill'
import { PILL_COLORS } from './tones'
import { plural } from './format'

interface GroupSectionProps {
  label: string
  color: string
  count: number
  status: GroupStatus
  open: boolean
  onToggle: () => void
  /** Products in this group that the selected tile's list already shows, so they are left out here */
  shownAbove?: { count: number; tileLabel: string }
  children?: ReactNode
}

export function GroupSection({ label, color, count, status, open, onToggle, shownAbove, children }: GroupSectionProps) {
  const hasNote = shownAbove !== undefined && shownAbove.count > 0
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${label}, ${plural(count, 'item')}, ${status.text}`}
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [styles.header, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <View style={[styles.square, { backgroundColor: color }]} />
        <Text variant="subheading" numberOfLines={1} style={styles.label}>
          {label}
        </Text>
        <Text tone="secondary" style={styles.count}>
          {count}
        </Text>
        <View style={styles.spacer} />
        <StatusPill tone={status.tone} text={status.text} />
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSubtle} />
      </Pressable>
      {open ? (
        <View style={styles.body}>
          {children}
          {hasNote ? (
            <Text variant="caption" tone="secondary" style={styles.note}>
              {shownAbove.count} more in “{shownAbove.tileLabel}” above
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

/**
 * A group's products as small chips instead of rows. A chip opens the item. Chips in
 * `lowKeys` get an orange outline and the word "low". Other chips for things that
 * expire soon get an orange outline.
 */
export function GroupChips({
  products,
  lowKeys,
  onOpen,
}: {
  products: StockInfo[]
  lowKeys?: Set<string>
  onOpen: (stock: StockInfo) => void
}) {
  return (
    <View style={styles.chips}>
      {products.map((stock) => {
        const low = lowKeys?.has(stock.key) ?? false
        const soon = !low && daysLeft(stock) <= USE_SOON_DAYS
        const warn = low || soon
        return (
          <View key={stock.key} style={[styles.chipClip, warn && styles.chipWarn]}>
            <Pressable
              onPress={() => onOpen(stock)}
              accessibilityRole="button"
              accessibilityLabel={`${stock.name}${low ? ', low' : ''}${soon ? ', use soon' : ''}`}
              android_ripple={{ color: colors.ripple }}
              hitSlop={4}
              style={styles.chip}
            >
              <Text variant="caption" style={{ color: warn ? PILL_COLORS.orange.text : colors.neutral[700] }}>
                {stock.name}
                {low ? ' · low' : ''}
              </Text>
            </Pressable>
          </View>
        )
      })}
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
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
  },
  pressed: { backgroundColor: colors.neutral[50] },
  square: { width: 20, height: 20, borderRadius: radii.md, opacity: 0.3 },
  label: { flexShrink: 1 },
  count: { fontVariant: ['tabular-nums'] },
  spacer: { flex: 1 },
  body: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  note: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], padding: spacing[3] },
  chipClip: {
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  chipWarn: { borderColor: colors.freshness.expiring },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing[3] },
})
