// "You still have …": asked before adding something to the shopping list that is still
// in stock. Ported from the web app's AlreadyInPantrySheet.

import { StyleSheet, View } from 'react-native'
import { usePantryStore } from '@pantry/data'
import { formatStockCount, getStock } from '@pantry/core/stock'
import type { FoodItem } from '@pantry/core'
import { BottomSheet, Button, Text, spacing } from '@/ui'
import { ChoiceButton } from './ChoiceButton'
import { describeProductStock } from './format'

export interface AlreadyInPantrySheetProps {
  item: FoodItem
  onAdd: () => void
  onUsedUpAndAdd: () => void
  onClose: () => void
}

/** Asked before adding something to the shopping list that is still in stock */
export function AlreadyInPantrySheet({ item, onAdd, onUsedUpAndAdd, onClose }: AlreadyInPantrySheetProps) {
  const inventory = usePantryStore((state) => state.inventory)
  const staples = usePantryStore((state) => state.staples)
  const stock = getStock(item.name, inventory, staples)
  const subtitle = describeProductStock(stock)

  return (
    <BottomSheet visible onClose={onClose} title={`You still have ${stock.name}`}>
      {subtitle ? <Text tone="secondary">{subtitle}</Text> : null}
      <View style={styles.choices}>
        <ChoiceButton
          primary
          title="Buy more"
          detail={
            stock.isEstimate
              ? 'Add to shopping list, keep what you have'
              : `Add to shopping list, keep the ${formatStockCount(stock)} you have`
          }
          onPress={onAdd}
        />
        <ChoiceButton title="I'm out of it" detail="Add to shopping list, remove from pantry" onPress={onUsedUpAndAdd} />
        <Button title="Cancel" variant="ghost" fullWidth onPress={onClose} />
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  choices: { gap: spacing[2] },
})
