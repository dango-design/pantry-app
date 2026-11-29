// "Add to pantry": review the items in the cart, then add them to the pantry. Ported from the
// web app's ShoppingListPage (handleReviewChecked / handleAddReviewedToInventory) and its
// ItemReviewList. Only the items that go into the pantry leave the list.

import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { usePantryStore, DEMO_HOUSEHOLD, DEMO_USER } from '@pantry/data'
import { todayDateString } from '@pantry/core/dates'
import { calculateFreshnessScore } from '@pantry/core/freshness'
import { estimateExpirationDate } from '@pantry/core/foodDatabase'
import { toReviewItem, type ReviewItem } from '@pantry/core/putAway'
import { getProductMemory } from '@pantry/core/stock'
import { Button, EmptyState, Notice, Screen, showSnackbar, spacing } from '@/ui'
import { ReviewItemCard, hapticSuccess, itemCount } from '@/features/shopping'

function leave() {
  if (router.canGoBack()) router.back()
  else router.replace('/shopping')
}

export default function PutAwayScreen() {
  const inventory = usePantryStore((s) => s.inventory)
  const staples = usePantryStore((s) => s.staples)
  const addItem = usePantryStore((s) => s.addItem)
  const removeShoppingItem = usePantryStore((s) => s.removeShoppingItem)

  // Products bought before go where they went last time
  const memory = useMemo(() => getProductMemory(inventory, staples), [inventory, staples])

  // The review starts from the cart as it is when this screen opens
  const [items, setItems] = useState<ReviewItem[]>(() => {
    const { shoppingList, inventory: rows, staples: stapleList } = usePantryStore.getState()
    const known = getProductMemory(rows, stapleList)
    return shoppingList.filter((item) => item.isChecked).map((item) => toReviewItem(item, known))
  })
  const [editingId, setEditingId] = useState<string | null>(null)

  const selected = items.filter((item) => item.selected)

  const confirm = () => {
    const purchaseDate = todayDateString()
    for (const item of selected) {
      const expirationDate = item.expirationDate || estimateExpirationDate(item.name, item.category, item.storageLocation)
      addItem({
        householdId: DEMO_HOUSEHOLD.id,
        name: item.name,
        brand: item.brand,
        category: item.category,
        quantity: item.quantity,
        quantityUnit: item.quantityUnit,
        originalQuantity: item.quantity,
        storageLocation: item.storageLocation,
        purchaseDate,
        expirationDate,
        expirationSource: item.expirationEdited ? 'manual' : 'calculated',
        freshnessScore: calculateFreshnessScore(purchaseDate, expirationDate),
        tags: [],
        addedBy: DEMO_USER.id,
        addedVia: 'manual',
        status: 'active',
      })
      // Only items that made it into the pantry leave the list
      removeShoppingItem(item.id)
    }

    hapticSuccess()
    const names = selected.map((item) => item.name)
    const shownNames = names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`
    showSnackbar(`Added ${itemCount(selected.length)} to your pantry: ${shownNames}`, {
      action: { label: 'View pantry', onPress: () => router.navigate('/pantry') },
      duration: 7000,
    })
    leave()
  }

  if (items.length === 0) {
    return (
      <Screen>
        <EmptyState
          icon="cart-outline"
          title="Nothing in the cart"
          message="Tap items on your shopping list to put them in the cart, then add them to the pantry."
          action={{ label: 'Back to the list', onPress: leave }}
        />
      </Screen>
    )
  }

  return (
    <Screen
      refreshable={false}
      footer={
        <View style={styles.footer}>
          <Button title="Cancel" variant="secondary" onPress={leave} style={styles.footerButton} fullWidth />
          <Button
            title={`Add ${itemCount(selected.length)}`}
            onPress={confirm}
            disabled={selected.length === 0}
            style={styles.footerButton}
            fullWidth
          />
        </View>
      }
    >
      <Notice message="Check where each item goes and when it expires. Tap the pencil to change details." />
      {items.map((item) => (
        <ReviewItemCard
          key={item.id}
          item={item}
          memory={memory}
          editing={editingId === item.id}
          onToggleEditing={() => setEditingId((current) => (current === item.id ? null : item.id))}
          onChange={(next) => setItems((current) => current.map((entry) => (entry.id === item.id ? next : entry)))}
          onRemove={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
        />
      ))}
    </Screen>
  )
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: spacing[3] },
  footerButton: { flex: 1 },
})
