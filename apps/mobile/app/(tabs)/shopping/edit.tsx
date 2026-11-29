// Edit one shopping list item: name, quantity, unit, notes, category, store and priority.
// Opens as /shopping/edit?id=<item id>. Saving calls updateShoppingItem.

import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import type { FoodCategory, QuantityUnit, ShoppingListItem } from '@pantry/core'
import { Button, ChoiceChips, EmptyState, Screen, TextField, spacing } from '@/ui'
import { CATEGORY_OPTIONS, UNIT_OPTIONS } from '@/foodOptions'
import { PRIORITY_OPTIONS, parsePositiveNumber, removeItemWithUndo } from '@/features/shopping'

function leave() {
  if (router.canGoBack()) router.back()
  else router.replace('/shopping')
}

export default function EditShoppingItemScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const item = usePantryStore((s) => s.shoppingList.find((entry) => entry.id === id))

  if (!item) {
    return (
      <Screen>
        <EmptyState
          icon="cart-outline"
          title="This item is no longer on your list"
          message="It may have been bought or removed on another device."
          action={{ label: 'Back to the list', onPress: leave }}
        />
      </Screen>
    )
  }

  // Keyed by id so the form starts fresh for each item
  return <EditForm key={item.id} item={item} />
}

function EditForm({ item }: { item: ShoppingListItem }) {
  const updateShoppingItem = usePantryStore((s) => s.updateShoppingItem)

  const [name, setName] = useState(item.name)
  const [quantityText, setQuantityText] = useState(item.quantity !== undefined && item.quantity > 0 ? String(item.quantity) : '')
  const [unit, setUnit] = useState<QuantityUnit>(item.quantityUnit ?? 'count')
  const [notes, setNotes] = useState(item.notes ?? '')
  const [category, setCategory] = useState<FoodCategory>(item.category ?? 'other')
  const [store, setStore] = useState(item.store ?? '')
  const [priority, setPriority] = useState<ShoppingListItem['priority']>(item.priority ?? 'normal')
  const [showErrors, setShowErrors] = useState(false)

  const trimmedName = name.trim()
  const quantity = parsePositiveNumber(quantityText)
  const nameError = trimmedName === '' ? 'Enter a name' : null
  const quantityError = quantityText.trim() !== '' && quantity === undefined ? 'Enter a number above 0, or leave it empty' : null

  const save = () => {
    if (nameError || quantityError) {
      setShowErrors(true)
      return
    }
    updateShoppingItem(item.id, {
      name: trimmedName,
      // Empty means "one", the same as a new item with no quantity
      quantity,
      quantityUnit: quantity !== undefined ? unit : item.quantityUnit,
      notes: notes.trim() || undefined,
      category,
      store: store.trim() || undefined,
      priority,
    })
    leave()
  }

  const remove = () => {
    removeItemWithUndo(item)
    leave()
  }

  return (
    <Screen
      refreshable={false}
      contentStyle={styles.content}
      footer={
        <View style={styles.footer}>
          <Button title="Remove" variant="secondary" icon="trash-outline" onPress={remove} style={styles.footerButton} fullWidth />
          <Button title="Save" onPress={save} style={styles.footerButton} fullWidth />
        </View>
      }
    >
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        autoCapitalize="sentences"
        returnKeyType="done"
        error={showErrors ? nameError : null}
      />
      <TextField
        label="Quantity"
        value={quantityText}
        onChangeText={setQuantityText}
        keyboardType="decimal-pad"
        placeholder="1"
        error={showErrors || quantityError ? quantityError : null}
        hint="Leave empty for one"
      />
      <ChoiceChips label="Unit" options={UNIT_OPTIONS} value={unit} onChange={setUnit} scroll />
      <TextField label="Notes" value={notes} onChangeText={setNotes} placeholder="Brand, size, anything to remember" multiline />
      <ChoiceChips label="Category" options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
      <TextField
        label="Store"
        value={store}
        onChangeText={setStore}
        placeholder="Where to buy it"
        autoCapitalize="words"
        returnKeyType="done"
      />
      <ChoiceChips label="Priority" options={PRIORITY_OPTIONS} value={priority} onChange={setPriority} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { gap: spacing[4] },
  footer: { flexDirection: 'row', gap: spacing[3] },
  footerButton: { flex: 1 },
})
