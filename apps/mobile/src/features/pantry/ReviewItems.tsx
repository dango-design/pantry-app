// Reads a photo of groceries or a receipt with the AI functions, then shows what it
// found to check, fix and add. Ported from the web app's ItemReviewList. The image
// comes from startImageAdd (smartAdd.ts) through handoff.ts.

import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { DEMO_HOUSEHOLD, DEMO_USER, processGroceryImage, processReceipt, usePantryStore } from '@pantry/data'
import { CATEGORIES, QUANTITY_UNITS } from '@pantry/core/constants'
import { calculateFreshnessScore } from '@pantry/core/freshness'
import { estimateExpiry } from '@pantry/core/itemDefaults'
import { getProductMemory } from '@pantry/core/stock'
import { todayDateString } from '@pantry/core/dates'
import type { ReviewItem } from '@pantry/core/putAway'
import {
  Button,
  Card,
  DateField,
  EmptyState,
  Icon,
  IconButton,
  LoadingView,
  Notice,
  Screen,
  SelectField,
  Text,
  TextField,
  colors,
  radii,
  screenPadding,
  showSnackbar,
  spacing,
} from '@/ui'
import { CATEGORY_OPTIONS, STORAGE_OPTIONS, UNIT_OPTIONS } from '@/foodOptions'
import { EXPIRY_CHOICES, locationLabel, longDate, plural } from './format'
import { takeImage, type ImageKind } from './handoff'
import { receiptPurchaseDate, toDetectedReviewItem } from './smartAdd'

type Phase = { name: 'working' } | { name: 'review' } | { name: 'error'; message: string; canRetry: boolean }

export function ReviewItems({ kind }: { kind: ImageKind }) {
  const [phase, setPhase] = useState<Phase>({ name: 'working' })
  const [items, setItems] = useState<ReviewItem[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const image = useRef<string | null>(null)

  const read = useCallback(async () => {
    const base64 = image.current
    if (!base64) {
      setPhase({ name: 'error', message: 'The photo is gone. Go back and take it again.', canRetry: false })
      return
    }
    setPhase({ name: 'working' })
    const { inventory, staples } = usePantryStore.getState()
    const memory = getProductMemory(inventory, staples)
    try {
      if (kind === 'receipt') {
        const result = await processReceipt(base64)
        if (!result.success || result.items.length === 0) {
          setPhase({ name: 'error', message: result.error || 'No items found on the receipt.', canRetry: Boolean(result.error) })
          return
        }
        const purchased = receiptPurchaseDate(result.date)
        setItems(result.items.map((item, index) => toDetectedReviewItem(item, index, memory, purchased)))
      } else {
        const result = await processGroceryImage(base64)
        if (!result.success || result.items.length === 0) {
          setPhase({ name: 'error', message: result.error || 'No items found in the photo.', canRetry: Boolean(result.error) })
          return
        }
        const today = todayDateString()
        setItems(result.items.map((item, index) => toDetectedReviewItem(item, index, memory, today)))
      }
      setPhase({ name: 'review' })
    } catch (error) {
      console.warn('Reading the image failed:', error)
      setPhase({ name: 'error', message: 'Could not read the image. Check your connection and try again.', canRetry: true })
    }
  }, [kind])

  useEffect(() => {
    image.current = takeImage()?.base64 ?? null
    void read()
  }, [read])

  const update = (id: string, updates: Partial<ReviewItem>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...updates } : item)))
  }

  // Keep an estimated date in step with name, category and place, unless the person picked it
  const updateDetails = (item: ReviewItem, updates: Partial<ReviewItem>) => {
    const next = { ...item, ...updates }
    if (!next.expirationEdited) {
      const memory = getProductMemory(usePantryStore.getState().inventory, usePantryStore.getState().staples)
      next.expirationDate = estimateExpiry(next.name, next.category, next.storageLocation, next.purchaseDate, memory).date
    }
    update(item.id, next)
  }

  const selected = items.filter((item) => item.selected && item.name.trim() !== '' && item.quantity > 0)

  const handleAdd = () => {
    const { addItem, deleteItem, inventory, staples } = usePantryStore.getState()
    const memory = getProductMemory(inventory, staples)
    const today = todayDateString()
    const addedIds: string[] = []
    for (const item of selected) {
      const purchaseDate = item.purchaseDate ?? today
      const expirationDate = item.expirationDate || estimateExpiry(item.name, item.category, item.storageLocation, purchaseDate, memory).date
      const added = addItem({
        householdId: DEMO_HOUSEHOLD.id,
        name: item.name.trim(),
        category: item.category,
        quantity: item.quantity,
        quantityUnit: item.quantityUnit,
        originalQuantity: item.quantity,
        storageLocation: item.storageLocation,
        brand: item.brand,
        purchaseDate,
        expirationDate,
        expirationSource: item.expirationEdited ? 'manual' : 'calculated',
        freshnessScore: calculateFreshnessScore(purchaseDate, expirationDate),
        tags: [],
        addedBy: DEMO_USER.id,
        addedVia: kind,
        status: 'active',
      })
      addedIds.push(added.id)
    }
    showSnackbar(`${plural(addedIds.length, 'item')} added to your pantry`, {
      undo: () => {
        for (const id of addedIds) deleteItem(id)
      },
    })
    router.dismissAll()
  }

  if (phase.name === 'working') {
    return (
      <Screen scroll={false}>
        <LoadingView message={kind === 'receipt' ? 'Reading the receipt…' : 'Finding the items in the photo…'} />
      </Screen>
    )
  }

  if (phase.name === 'error') {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title={kind === 'receipt' ? 'Could not read the receipt' : 'Could not read the photo'}
          message={phase.message}
          action={phase.canRetry && image.current ? { label: 'Try again', onPress: () => void read() } : { label: 'Go back', onPress: () => router.back() }}
        />
        <Button title="Type the items instead" variant="ghost" style={styles.center} onPress={() => router.replace('/pantry/add')} />
      </Screen>
    )
  }

  return (
    <Screen
      scroll={false}
      padded={false}
      footer={
        <Button title={`Add ${plural(selected.length, 'item')}`} size="lg" fullWidth disabled={selected.length === 0} onPress={handleAdd} />
      }
    >
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={<Notice message="Check what was found. Tap an item to leave it out, or the pencil to fix it." />}
        ListEmptyComponent={<EmptyState title="Nothing left to add" message="You removed every item." />}
        ItemSeparatorComponent={Gap}
        renderItem={({ item }) => (
          <ReviewCard
            item={item}
            editing={editingId === item.id}
            onToggle={() => update(item.id, { selected: !item.selected })}
            onEdit={() => setEditingId(editingId === item.id ? null : item.id)}
            onRemove={() => setItems((current) => current.filter((row) => row.id !== item.id))}
            onChange={(updates) => update(item.id, updates)}
            onChangeDetails={(updates) => updateDetails(item, updates)}
          />
        )}
      />
    </Screen>
  )
}

function Gap() {
  return <View style={styles.gap} />
}

interface ReviewCardProps {
  item: ReviewItem
  editing: boolean
  onToggle: () => void
  onEdit: () => void
  onRemove: () => void
  onChange: (updates: Partial<ReviewItem>) => void
  onChangeDetails: (updates: Partial<ReviewItem>) => void
}

function ReviewCard({ item, editing, onToggle, onEdit, onRemove, onChange, onChangeDetails }: ReviewCardProps) {
  const unitLabel = QUANTITY_UNITS[item.quantityUnit]?.label ?? item.quantityUnit
  return (
    <Card padded={false} style={item.selected ? styles.selected : styles.unselected}>
      <View style={styles.cardRow}>
        <Pressable
          onPress={onToggle}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.selected }}
          accessibilityLabel={item.name}
          android_ripple={{ color: colors.ripple }}
          style={styles.cardMain}
        >
          <View style={[styles.check, item.selected && styles.checkOn]}>
            {item.selected ? <Icon name="checkmark" size={16} color={colors.textInverse} /> : null}
          </View>
          <View style={styles.cardText}>
            <Text variant="bodyStrong" numberOfLines={2}>
              {item.name || 'No name'}
              {item.brand ? <Text tone="secondary"> · {item.brand}</Text> : null}
            </Text>
            <Text variant="caption" tone="secondary">
              {item.quantity} {unitLabel} · {CATEGORIES[item.category]?.label ?? item.category}
            </Text>
            <Text variant="caption" tone="secondary">
              {locationLabel(item.storageLocation)}
              {item.expirationDate ? ` · Expires ${longDate(item.expirationDate)}` : ''}
            </Text>
          </View>
        </Pressable>
        <IconButton icon={editing ? 'chevron-up' : 'create-outline'} accessibilityLabel={`Edit ${item.name}`} onPress={onEdit} size={20} color={colors.textSecondary} />
        <IconButton icon="trash-outline" accessibilityLabel={`Remove ${item.name}`} onPress={onRemove} size={20} color={colors.textSecondary} />
      </View>

      {editing ? (
        <View style={styles.edit}>
          <TextField label="Name" value={item.name} onChangeText={(name) => onChangeDetails({ name })} autoCapitalize="words" />
          <View style={styles.pair}>
            <View style={styles.fill}>
              <TextField
                label="Amount"
                defaultValue={String(item.quantity)}
                keyboardType="decimal-pad"
                onChangeText={(text) => {
                  const value = Number(text.replace(',', '.'))
                  onChange({ quantity: Number.isFinite(value) && value > 0 ? value : 0 })
                }}
                error={item.quantity > 0 ? null : 'Enter more than 0'}
              />
            </View>
            <View style={styles.fill}>
              <SelectField label="Unit" value={item.quantityUnit} options={UNIT_OPTIONS} onChange={(quantityUnit) => onChange({ quantityUnit })} />
            </View>
          </View>
          <SelectField label="Category" value={item.category} options={CATEGORY_OPTIONS} onChange={(category) => onChangeDetails({ category })} />
          <SelectField label="Location" value={item.storageLocation} options={STORAGE_OPTIONS} onChange={(storageLocation) => onChangeDetails({ storageLocation })} />
          {item.expirationDate !== undefined ? (
            <DateField
              label="Expiration date"
              value={item.expirationDate}
              quickChoices={EXPIRY_CHOICES}
              onChange={(expirationDate) => onChange({ expirationDate, expirationEdited: true })}
              hint={item.expirationEdited ? undefined : 'Estimated from the type of food and where it is kept'}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignSelf: 'center' },
  list: { padding: screenPadding, gap: 0 },
  gap: { height: spacing[2] },
  selected: { borderColor: colors.primary, borderWidth: 2 },
  unselected: { opacity: 0.7 },
  cardRow: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing[1] },
  cardMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[3], minHeight: 64 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.neutral[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  cardText: { flex: 1, gap: 1 },
  edit: {
    gap: spacing[3],
    padding: spacing[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    borderRadius: radii.xl,
  },
  pair: { flexDirection: 'row', gap: spacing[3], alignItems: 'flex-start' },
})
