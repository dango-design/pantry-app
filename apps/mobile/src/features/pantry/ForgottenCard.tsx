// "Haven't touched in a while": products nobody has used or changed for 3 weeks or
// more. A row shows "Still have it", the usual answer, and a ⋮ button for "Used it
// up" and "Threw it out". Tapping the name opens the item. Ported from the web app's
// ForgottenCard; the More menu is a sheet here.

import { useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import type { StockInfo } from '@pantry/core/stock'
import { describeUntouched, type ForgottenProduct } from '@pantry/core/pantryInsights'
import { BottomSheet, Button, IconButton, ListRow, Text, cardShadow, colors, radii, spacing } from '@/ui'

interface ForgottenCardProps {
  products: ForgottenProduct[]
  onStillHave: (stock: StockInfo) => void
  onUsedUp: (stock: StockInfo) => void
  onThrewOut: (stock: StockInfo) => void
  initialCount?: number
}

export function ForgottenCard({ products, onStillHave, onUsedUp, onThrewOut, initialCount = 5 }: ForgottenCardProps) {
  const [expanded, setExpanded] = useState(false)
  const [menuFor, setMenuFor] = useState<StockInfo | null>(null)

  if (products.length === 0) return null

  const hasMore = products.length > initialCount
  const shown = expanded || !hasMore ? products : products.slice(0, initialCount)

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text variant="subheading" style={styles.title} accessibilityRole="header">
          Haven&apos;t touched in a while
        </Text>
        <Text variant="caption" tone="secondary">
          {products.length}
        </Text>
      </View>
      <Text variant="caption" tone="secondary" style={styles.intro}>
        Still in date, but nobody has used or changed these for 3 weeks or more.
      </Text>

      {shown.map(({ stock, days }) => (
        <View key={stock.key} style={styles.row}>
          <Pressable
            onPress={() => router.push(`/pantry/item/${stock.items[0].id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${stock.name}, ${describeUntouched(days)} since last touched`}
            android_ripple={{ color: colors.ripple }}
            style={({ pressed }) => [styles.name, pressed && Platform.OS === 'ios' && styles.pressed]}
          >
            <Text variant="bodyStrong" numberOfLines={1}>
              {stock.name}
            </Text>
            <Text variant="caption" tone="secondary">
              {describeUntouched(days)}
            </Text>
          </Pressable>
          <Button
            title="Still have it"
            variant="secondary"
            size="sm"
            accessibilityLabel={`Still have it, ${stock.name}`}
            onPress={() => onStillHave(stock)}
          />
          <IconButton
            icon="ellipsis-vertical"
            size={18}
            color={colors.textSecondary}
            accessibilityLabel={`More for ${stock.name}`}
            onPress={() => setMenuFor(stock)}
          />
        </View>
      ))}

      {hasMore ? (
        <Pressable
          onPress={() => setExpanded((value) => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          android_ripple={{ color: colors.ripple }}
          style={styles.more}
        >
          <Text variant="bodyStrong">{expanded ? 'Show fewer' : `See all ${products.length}`}</Text>
        </Pressable>
      ) : null}

      <BottomSheet visible={menuFor !== null} onClose={() => setMenuFor(null)} title={menuFor?.name}>
        <View style={styles.menu}>
          <ListRow
            icon="checkmark-done-outline"
            title="Used it up"
            chevron={false}
            onPress={() => {
              const stock = menuFor
              setMenuFor(null)
              if (stock) onUsedUp(stock)
            }}
          />
          <ListRow
            icon="trash-outline"
            title="Threw it out"
            chevron={false}
            divider
            onPress={() => {
              const stock = menuFor
              setMenuFor(null)
              if (stock) onThrewOut(stock)
            }}
          />
        </View>
      </BottomSheet>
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
  header: { flexDirection: 'row', alignItems: 'baseline', gap: spacing[3], paddingHorizontal: spacing[4], paddingTop: spacing[3] },
  title: { flex: 1 },
  intro: { paddingHorizontal: spacing[4], paddingTop: 2, paddingBottom: spacing[2] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingRight: spacing[1],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  name: { flex: 1, minHeight: 56, justifyContent: 'center', paddingLeft: spacing[4], paddingRight: spacing[2], paddingVertical: spacing[2] },
  pressed: { backgroundColor: colors.neutral[50] },
  more: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  menu: { marginHorizontal: -spacing[4] },
})
