// One item in the "Add to pantry" review, ported from the web app's ItemReviewList.
// Tap the circle to include or leave out the item, the pencil to change details, the trash to
// drop it from the review (it stays on the shopping list).

import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { CATEGORIES, QUANTITY_UNITS, STORAGE_LOCATIONS } from '@pantry/core/constants'
import { formatDateString } from '@pantry/core/dates'
import { estimateExpiry } from '@pantry/core/itemDefaults'
import type { ReviewItem } from '@pantry/core/putAway'
import type { ProductMemory } from '@pantry/core/stock'
import { ChoiceChips, DateField, Icon, IconButton, Text, TextField, colors, radii, spacing } from '@/ui'
import { CATEGORY_OPTIONS, STORAGE_OPTIONS, UNIT_OPTIONS } from '@/foodOptions'
import { parsePositiveNumber } from './options'

interface ReviewItemCardProps {
  item: ReviewItem
  /** What the household bought before, so a re-estimated date can use a shelf life they typed */
  memory: ProductMemory[]
  editing: boolean
  onToggleEditing: () => void
  onChange: (next: ReviewItem) => void
  onRemove: () => void
}

export function ReviewItemCard({ item, memory, editing, onToggleEditing, onChange, onRemove }: ReviewItemCardProps) {
  const unitLabel = QUANTITY_UNITS[item.quantityUnit]?.label ?? item.quantityUnit
  const categoryLabel = CATEGORIES[item.category]?.label ?? item.category
  const storageLabel = STORAGE_LOCATIONS[item.storageLocation]?.label ?? item.storageLocation

  return (
    <View style={[styles.card, item.selected ? styles.selected : styles.unselected]}>
      <View style={styles.main}>
        <Pressable
          onPress={() => onChange({ ...item, selected: !item.selected })}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.selected }}
          accessibilityLabel={`Add ${item.name}`}
          android_ripple={{ color: colors.ripple, borderless: true, radius: 24 }}
          style={styles.selectArea}
        >
          <View style={[styles.circle, item.selected && styles.circleOn]}>
            {item.selected ? <Icon name="checkmark" size={16} color={colors.textInverse} /> : null}
          </View>
        </Pressable>

        <View style={styles.text}>
          <Text variant="bodyStrong" numberOfLines={2}>
            {item.name}
            {item.brand ? <Text tone="secondary"> - {item.brand}</Text> : null}
          </Text>
          <Text variant="body" tone="secondary">
            {item.quantity} {unitLabel} · {categoryLabel}
          </Text>
          <Text variant="caption" tone="secondary">
            {storageLabel}
            {item.expirationDate ? ` · Expires ${formatDateString(item.expirationDate)}` : ''}
          </Text>
        </View>

        <IconButton
          icon={editing ? 'chevron-up' : 'create-outline'}
          size={20}
          color={colors.textSecondary}
          accessibilityLabel={editing ? `Close details of ${item.name}` : `Edit ${item.name}`}
          onPress={onToggleEditing}
        />
        <IconButton
          icon="trash-outline"
          size={20}
          color={colors.textSecondary}
          accessibilityLabel={`Leave ${item.name} out`}
          onPress={onRemove}
        />
      </View>

      {editing ? <ReviewItemForm item={item} memory={memory} onChange={onChange} /> : null}
    </View>
  )
}

/** The details form under a card. Mounted only while open. */
function ReviewItemForm({ item, memory, onChange }: { item: ReviewItem; memory: ProductMemory[]; onChange: (next: ReviewItem) => void }) {
  // Text being typed that is not a valid value yet. null shows the item's own value.
  const [quantityDraft, setQuantityDraft] = useState<string | null>(null)

  // Keep an estimated expiration in step with the name, category and storage, unless the
  // person typed the date themselves
  const updateDetails = (updates: Partial<ReviewItem>) => {
    const next = { ...item, ...updates }
    if (next.expirationDate && !next.expirationEdited) {
      next.expirationDate = estimateExpiry(next.name, next.category, next.storageLocation, next.purchaseDate, memory).date
    }
    onChange(next)
  }

  return (
    <View style={styles.form}>
      <TextField label="Name" value={item.name} onChangeText={(name) => updateDetails({ name })} autoCapitalize="sentences" />

      <TextField
        label="Quantity"
        value={quantityDraft ?? String(item.quantity)}
        keyboardType="decimal-pad"
        onChangeText={(text) => {
          setQuantityDraft(text)
          const quantity = parsePositiveNumber(text)
          if (quantity !== undefined) onChange({ ...item, quantity })
        }}
        onBlur={() => setQuantityDraft(null)}
      />
      <ChoiceChips label="Unit" options={UNIT_OPTIONS} value={item.quantityUnit} onChange={(quantityUnit) => onChange({ ...item, quantityUnit })} scroll />
      <ChoiceChips label="Category" options={CATEGORY_OPTIONS} value={item.category} onChange={(category) => updateDetails({ category })} scroll />
      <ChoiceChips
        label="Storage"
        options={STORAGE_OPTIONS}
        value={item.storageLocation}
        onChange={(storageLocation) => updateDetails({ storageLocation })}
        scroll
      />

      {item.expirationDate !== undefined && (
        <DateField
          label="Expiration date"
          value={item.expirationDate}
          hint={item.expirationEdited ? undefined : 'Estimated based on item type and storage'}
          onChange={(expirationDate) => onChange({ ...item, expirationDate, expirationEdited: true })}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radii.xl, borderWidth: 2, overflow: 'hidden' },
  selected: { borderColor: colors.primary },
  unselected: { borderColor: 'transparent' },
  main: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing[2], paddingRight: spacing[1] },
  selectArea: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.neutral[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { flex: 1, gap: 2 },
  form: {
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[4],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
})
