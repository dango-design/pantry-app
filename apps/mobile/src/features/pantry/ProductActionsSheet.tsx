// Quick actions for one product, opened from a row's ⋮ button or a long press:
// use one / add one (for units you count), add to the shopping list, used it all,
// and open the item.

import { StyleSheet, View } from 'react-native'
import { formatStockCount, type StockInfo } from '@pantry/core/stock'
import { isDiscreteUnit } from '@pantry/core/units'
import { placeLabel } from '@pantry/core/pantryOverview'
import { ActionSheet, Button, Text, spacing, useLastValue, type ActionSheetAction } from '@/ui'

interface ProductActionsSheetProps {
  stock: StockInfo | null
  onClose: () => void
  onAdjust: (stock: StockInfo, delta: 1 | -1) => void
  onAddToList: (stock: StockInfo) => void
  onUsedUp: (stock: StockInfo) => void
  onOpen: (stock: StockInfo) => void
}

export function ProductActionsSheet({ stock: open, onClose, onAdjust, onAddToList, onUsedUp, onOpen }: ProductActionsSheetProps) {
  // Keep showing the last product while the sheet slides closed
  const stock = useLastValue(open)
  const counted = stock ? isDiscreteUnit(stock.unit) : false
  const item = stock?.items[0]

  // Each action closes the sheet first, so the message under it is not hidden
  const run = (action: (stock: StockInfo) => void) => () => {
    if (!stock) return
    onClose()
    action(stock)
  }

  const actions: ActionSheetAction[] = stock
    ? [
        { label: 'Add to shopping list', icon: 'cart-outline', onPress: () => onAddToList(stock) },
        { label: 'Used it all', subtitle: 'Removes it from the pantry', icon: 'checkmark-done-outline', onPress: () => onUsedUp(stock) },
        { label: 'Open item', subtitle: 'Details, used some, keep in stock', icon: 'open-outline', chevron: true, onPress: () => onOpen(stock) },
      ]
    : []

  return (
    <ActionSheet visible={open !== null} onClose={onClose} title={stock?.name} actions={actions}>
      {stock ? (
        <>
          <Text tone="secondary">
            {formatStockCount(stock)} left{item ? ` · ${placeLabel(item.storageLocation)}` : ''}
            {stock.items.length > 1 ? ` · ${stock.items.length} batches` : ''}
          </Text>
          {counted ? (
            <View style={styles.pair}>
              <Button title="Use one" icon="remove" variant="secondary" size="lg" style={styles.half} fullWidth onPress={run((s) => onAdjust(s, -1))} />
              <Button title="Add one" icon="add" variant="secondary" size="lg" style={styles.half} fullWidth onPress={run((s) => onAdjust(s, 1))} />
            </View>
          ) : null}
        </>
      ) : null}
    </ActionSheet>
  )
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: spacing[2] },
  half: { flex: 1 },
})
