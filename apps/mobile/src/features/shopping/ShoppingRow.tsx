// One shopping list item, ported from the web app's ShoppingRow.
// The checkbox and the name are one large button, so the whole left side of the row puts the
// item in the cart. The quantity buttons and the menu button sit outside it. A long press on
// the row opens the same menu (edit, remove).

import { memo } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { formatQuantity } from '@pantry/core/mealPlan'
import { isSameName } from '@pantry/core/pantryMatch'
import type { StapleHint } from '@pantry/core/stockHint'
import type { FoodItem, ShoppingListItem } from '@pantry/core'
import { Icon, IconButton, Text, colors, fontSize, radii, spacing } from '@/ui'
import { QuantityStepper } from './QuantityStepper'

interface ShoppingRowProps {
  item: ShoppingListItem
  /** Stock line for an item that matches a staple. Shown in place of the "at home" line. */
  stapleHint?: StapleHint
  /** A pantry item still in stock under this name, for items that are not staples */
  atHome?: FoodItem
  onToggle: (item: ShoppingListItem) => void
  onQuantityChange: (item: ShoppingListItem, quantity: number) => void
  onOpenMenu: (item: ShoppingListItem) => void
}

const HINT_COLORS: Record<StapleHint['status'], string> = {
  out: colors.dangerText,
  low: colors.warning,
  ok: colors.textSecondary,
}

function ShoppingRowView({ item, stapleHint, atHome, onToggle, onQuantityChange, onOpenMenu }: ShoppingRowProps) {
  // A quantity of 0 is treated as not set, which means "one"
  const quantity = item.quantity !== undefined && item.quantity > 0 ? item.quantity : undefined
  const checked = item.isChecked
  // Hints help decide what to buy, so they stop once the item is in the cart
  const showStapleHint = !checked && stapleHint !== undefined
  const showAtHome = !checked && !stapleHint && atHome !== undefined
  const quantityText = quantity !== undefined ? (item.quantityUnit ? formatQuantity(quantity, item.quantityUnit) : String(quantity)) : undefined

  const atHomeText = atHome
    ? `${formatQuantity(atHome.quantity, atHome.quantityUnit)} at home${isSameName(atHome.name, item.name) ? '' : ` (${atHome.name})`}`
    : ''
  const spokenDetail = [
    checked && quantityText ? quantityText : undefined,
    item.notes,
    showStapleHint ? stapleHint.text : undefined,
    showAtHome ? atHomeText : undefined,
  ].filter(Boolean).join('. ')

  return (
    <View style={[styles.card, checked && styles.cardChecked]}>
      <Pressable
        onPress={() => onToggle(item)}
        onLongPress={() => onOpenMenu(item)}
        delayLongPress={400}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={item.name}
        accessibilityHint={spokenDetail || undefined}
        accessibilityActions={[{ name: 'longpress', label: 'Edit or remove' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'longpress') onOpenMenu(item)
        }}
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [styles.toggle, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <View style={styles.boxArea}>
          <View style={[styles.box, checked && styles.boxChecked]}>
            {checked ? <Icon name="checkmark" size={18} color={colors.textInverse} /> : null}
          </View>
        </View>
        <View style={styles.text}>
          <Text style={[styles.name, checked && styles.nameChecked]}>
            {item.name}
            {/* Unchecked rows show the quantity between the minus and plus buttons */}
            {checked && quantityText ? ` (${quantityText})` : ''}
          </Text>
          {item.notes ? (
            <Text variant="caption" tone="subtle" numberOfLines={2}>
              {item.notes}
            </Text>
          ) : null}
          {!checked && (item.priority === 'high' || item.store) ? (
            <Text variant="caption" tone="secondary" numberOfLines={1}>
              {[item.priority === 'high' ? 'High priority' : undefined, item.store].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          {showStapleHint ? (
            <Text variant="caption" style={{ color: HINT_COLORS[stapleHint.status] }}>
              {stapleHint.text}
            </Text>
          ) : null}
          {showAtHome ? (
            <View style={styles.atHome}>
              <Icon name="home-outline" size={12} color={colors.warning} />
              <Text variant="caption" style={styles.atHomeText}>
                {atHomeText}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>

      {!checked && (
        <QuantityStepper
          name={item.name}
          quantity={quantity}
          unit={item.quantityUnit}
          onChange={(next) => onQuantityChange(item, next)}
        />
      )}

      <IconButton
        icon="ellipsis-vertical"
        size={18}
        color={colors.textSecondary}
        accessibilityLabel={`More for ${item.name}`}
        onPress={() => onOpenMenu(item)}
      />
    </View>
  )
}

export const ShoppingRow = memo(ShoppingRowView)

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  cardChecked: { backgroundColor: colors.neutral[50] },
  toggle: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingRight: spacing[1] },
  pressed: { backgroundColor: colors.neutral[50] },
  boxArea: { width: 52, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  box: {
    width: 26,
    height: 26,
    borderRadius: radii.md,
    borderWidth: 2,
    borderColor: colors.neutral[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { flex: 1, paddingVertical: spacing[2], gap: 2 },
  name: { ...fontSize.base, color: colors.text },
  nameChecked: { color: colors.textSubtle, textDecorationLine: 'line-through' },
  atHome: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  atHomeText: { color: colors.warning, flexShrink: 1 },
})
