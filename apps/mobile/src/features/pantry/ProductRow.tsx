// One product on a line: category dot, name, amount (and place), freshness pill, and
// a button for quick actions. Tapping the line opens the item; a long press opens the
// quick actions too. ProductList puts rows in a white card with lines between them.

import { memo } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { CATEGORY_TONES } from '@pantry/core/constants'
import { formatStockCount, type StockInfo } from '@pantry/core/stock'
import { getFreshnessPill, placeLabel } from '@pantry/core/pantryOverview'
import { IconButton, Text, colors, spacing } from '@/ui'
import { StatusPill } from './StatusPill'

interface ProductRowProps {
  stock: StockInfo
  /** Show where it is kept. Off inside a place group, where the header already says it. */
  showLocation?: boolean
  divider?: boolean
  onOpen: (stock: StockInfo) => void
  onActions: (stock: StockInfo) => void
}

export const ProductRow = memo(function ProductRow({ stock, showLocation = true, divider = false, onOpen, onActions }: ProductRowProps) {
  const item = stock.items[0]
  const tone = CATEGORY_TONES[stock.category] ?? CATEGORY_TONES.other
  const pill = item ? getFreshnessPill(item.expirationDate) : null
  const amount = formatStockCount(stock)
  const place = item ? placeLabel(item.storageLocation) : ''
  const detail = showLocation && place ? `${amount} · ${place}` : amount

  return (
    <View style={[styles.row, divider && styles.divider]}>
      <Pressable
        onPress={() => onOpen(stock)}
        onLongPress={() => onActions(stock)}
        accessibilityRole="button"
        accessibilityLabel={`${stock.name}, ${detail}${pill ? `, ${pill.text}` : ''}`}
        accessibilityHint="Opens the item. Long press for quick actions."
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [styles.main, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <View style={[styles.dot, { backgroundColor: tone.strip }]} />
        <View style={styles.text}>
          <Text variant="bodyStrong" numberOfLines={2}>
            {stock.name}
          </Text>
          <Text variant="caption" tone="secondary" numberOfLines={1}>
            {detail}
          </Text>
        </View>
        {pill ? <StatusPill tone={pill.tone} text={pill.text} /> : null}
      </Pressable>
      <IconButton
        icon="ellipsis-vertical"
        size={18}
        color={colors.textSecondary}
        accessibilityLabel={`Quick actions for ${stock.name}`}
        onPress={() => onActions(stock)}
      />
    </View>
  )
})

/** Rows of products with a line between each. Put it inside a Card or TilePanel. */
export function ProductList({
  products,
  showLocation,
  onOpen,
  onActions,
}: {
  products: StockInfo[]
  showLocation?: boolean
  onOpen: (stock: StockInfo) => void
  onActions: (stock: StockInfo) => void
}) {
  return (
    <View>
      {products.map((stock, index) => (
        <ProductRow
          key={stock.key}
          stock={stock}
          showLocation={showLocation}
          divider={index > 0}
          onOpen={onOpen}
          onActions={onActions}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing[1] },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  main: {
    flex: 1,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingLeft: spacing[4],
    paddingRight: spacing[1],
    paddingVertical: spacing[2],
  },
  pressed: { backgroundColor: colors.neutral[50] },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { flex: 1, gap: 1 },
})
