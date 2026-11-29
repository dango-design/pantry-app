// The shopping list, ported from the web app's ShoppingListPage.
//
// Quick add sits at the top. Items still to buy are grouped by category; tapping a row puts it
// in the cart. Checked rows stay in place for a moment (so the check is easy to see), then move
// to "In the cart" at the bottom. "Add to pantry" opens a review screen. Every change goes
// through the pantry store, which saves on the phone first and syncs when there is a signal.

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { RefreshControl, SectionList, StyleSheet, View, type TextInput } from 'react-native'
import { Stack, router } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { CATEGORIES } from '@pantry/core/constants'
import { findStockedInPantry } from '@pantry/core/pantryMatch'
import { getStapleHint, type StapleHint } from '@pantry/core/stockHint'
import { getRestockSuggestions, type RestockSuggestion } from '@pantry/core/stock'
import type { FoodCategory, FoodItem, ShoppingListItem } from '@pantry/core'
import {
  Button,
  EmptyState,
  HeaderSettingsButton,
  Icon,
  IconButton,
  Screen,
  Snackbar,
  Text,
  colors,
  confirmDialog,
  screenPadding,
  showSnackbar,
  spacing,
  useSyncRefresh,
} from '@/ui'
import {
  ItemMenuSheet,
  ListMenuSheet,
  QuickAddBar,
  RestockSuggestionRow,
  ShoppingRow,
  hapticAdd,
  hapticToggle,
  itemCount,
  removeItemWithUndo,
  removeManyWithUndo,
} from '@/features/shopping'

/** How long a checked row stays in its category before it moves to the cart */
const SETTLE_MS = 700

type Row =
  | { type: 'item'; item: ShoppingListItem }
  | { type: 'suggestion'; suggestion: RestockSuggestion }

interface Section {
  key: string
  kind: 'category' | 'suggested' | 'cart'
  title: string
  color?: string
  data: Row[]
}

interface RowHints {
  stapleHint?: StapleHint
  atHome?: FoodItem
}

export default function ShoppingScreen() {
  const shoppingList = usePantryStore((s) => s.shoppingList)
  const inventory = usePantryStore((s) => s.inventory)
  const staples = usePantryStore((s) => s.staples)
  const addShoppingItem = usePantryStore((s) => s.addShoppingItem)
  const updateShoppingItem = usePantryStore((s) => s.updateShoppingItem)
  const toggleShoppingItem = usePantryStore((s) => s.toggleShoppingItem)
  const clearCheckedItems = usePantryStore((s) => s.clearCheckedItems)

  const { refreshing, onRefresh } = useSyncRefresh()
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const [menuItem, setMenuItem] = useState<ShoppingListItem | null>(null)
  const [itemMenuOpen, setItemMenuOpen] = useState(false)
  const [listMenuOpen, setListMenuOpen] = useState(false)

  // ----- Check off -----

  // Rows checked a moment ago. They stay in their category, drawn as checked, until the timer ends.
  const [settling, setSettling] = useState<ReadonlySet<string>>(() => new Set())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => {
    const pending = timers.current
    return () => {
      for (const timer of pending.values()) clearTimeout(timer)
    }
  }, [])

  const stopSettling = useCallback((id: string) => {
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
    setSettling((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])

  const handleToggle = useCallback(
    (item: ShoppingListItem) => {
      // Read the latest state: a sync may have changed the row since it was drawn
      const current = usePantryStore.getState().shoppingList.find((i) => i.id === item.id)
      if (!current) return
      const checking = !current.isChecked
      toggleShoppingItem(item.id)
      hapticToggle(checking)
      stopSettling(item.id)
      if (checking) {
        setSettling((prev) => new Set(prev).add(item.id))
        timers.current.set(
          item.id,
          setTimeout(() => stopSettling(item.id), SETTLE_MS)
        )
      }
    },
    [toggleShoppingItem, stopSettling]
  )

  const handleQuantityChange = useCallback(
    (item: ShoppingListItem, quantity: number) => updateShoppingItem(item.id, { quantity }),
    [updateShoppingItem]
  )

  const handleAddSuggestion = useCallback(
    (suggestion: RestockSuggestion) => {
      addShoppingItem({
        shoppingListId: 'demo-list',
        name: suggestion.name,
        category: suggestion.category,
        quantity: suggestion.quantity,
        quantityUnit: suggestion.unit,
        isChecked: false,
        source: 'low_stock',
        priority: 'normal',
      })
      hapticAdd()
    },
    [addShoppingItem]
  )

  // ----- Derived lists -----

  // What to buy again: staples that are low or out, other products that are low, and products
  // used up lately that are no longer in the pantry
  const suggestions = useMemo(
    () => getRestockSuggestions(inventory, staples, shoppingList),
    [inventory, staples, shoppingList]
  )

  // A staple shows its estimated count. Other items get flagged when they are still stocked at
  // home (for example added from a recipe).
  const hints = useMemo(() => {
    const now = new Date()
    const map = new Map<string, RowHints>()
    for (const item of shoppingList) {
      if (item.isChecked) continue
      const stapleHint = getStapleHint(item.name, inventory, staples, now)
      map.set(item.id, { stapleHint, atHome: stapleHint ? undefined : findStockedInPantry(item.name, inventory) })
    }
    return map
  }, [shoppingList, inventory, staples])

  const cartCount = useMemo(() => shoppingList.filter((item) => item.isChecked).length, [shoppingList])

  const sections = useMemo((): Section[] => {
    // Items still to buy (and rows checked a moment ago), grouped by category in list order
    const groups = new Map<FoodCategory, ShoppingListItem[]>()
    const cart: ShoppingListItem[] = []
    for (const item of shoppingList) {
      if (item.isChecked && !settling.has(item.id)) {
        cart.push(item)
        continue
      }
      const category = item.category || 'other'
      const group = groups.get(category)
      if (group) group.push(item)
      else groups.set(category, [item])
    }

    const result: Section[] = [...groups].map(([category, items]) => ({
      key: `category-${category}`,
      kind: 'category',
      title: CATEGORIES[category]?.label ?? category,
      color: CATEGORIES[category]?.color ?? colors.neutral[500],
      data: items.map((item) => ({ type: 'item', item })),
    }))

    if (suggestions.length > 0) {
      const shown = suggestions.slice(0, 5)
      result.push({
        key: 'suggested',
        kind: 'suggested',
        title: `Suggested (${suggestions.length})`,
        data: shown.map((suggestion) => ({ type: 'suggestion', suggestion })),
      })
    }

    // The most recently checked first. Items with no check time go last.
    if (cart.length > 0) {
      cart.sort((a, b) => (b.checkedAt ?? '').localeCompare(a.checkedAt ?? ''))
      result.push({
        key: 'cart',
        kind: 'cart',
        title: `In the cart (${cart.length})`,
        data: cart.map((item) => ({ type: 'item', item })),
      })
    }
    return result
  }, [shoppingList, settling, suggestions])

  // ----- List actions -----

  const openPutAway = useCallback(() => router.push('/shopping/put-away'), [])

  const clearCart = useCallback(async () => {
    const count = usePantryStore.getState().shoppingList.filter((item) => item.isChecked).length
    if (count === 0) return
    const confirmed = await confirmDialog({
      title: 'Clear the cart?',
      message: `The ${itemCount(count)} in the cart leave the list. They are not added to the pantry.`,
      confirmLabel: 'Clear cart',
      destructive: true,
    })
    if (!confirmed) return
    const removed = clearCheckedItems()
    showSnackbar(`Cart cleared. ${itemCount(removed.length)} removed.`, {
      undo: () => {
        const { addShoppingItem: add } = usePantryStore.getState()
        for (const item of removed) add(item)
      },
      duration: 7000,
    })
  }, [clearCheckedItems])

  const clearList = useCallback(async () => {
    const items = usePantryStore.getState().shoppingList
    if (items.length === 0) return
    const confirmed = await confirmDialog({
      title: 'Clear the whole list?',
      message: `All ${itemCount(items.length)} leave the list, including the ones in the cart.`,
      confirmLabel: 'Clear list',
      destructive: true,
    })
    if (!confirmed) return
    removeManyWithUndo(items, `List cleared. ${itemCount(items.length)} removed.`)
  }, [])

  const openItemMenu = useCallback((item: ShoppingListItem) => {
    setMenuItem(item)
    setItemMenuOpen(true)
  }, [])

  // ----- Rendering -----

  const renderItem = useCallback(
    ({ item: row }: { item: Row }) => {
      if (row.type === 'suggestion') {
        return <RestockSuggestionRow suggestion={row.suggestion} onAdd={handleAddSuggestion} />
      }
      const rowHints = hints.get(row.item.id)
      return (
        <ShoppingRow
          item={row.item}
          stapleHint={rowHints?.stapleHint}
          atHome={rowHints?.atHome}
          onToggle={handleToggle}
          onQuantityChange={handleQuantityChange}
          onOpenMenu={openItemMenu}
        />
      )
    },
    [hints, handleAddSuggestion, handleToggle, handleQuantityChange, openItemMenu]
  )

  const renderSectionHeader = useCallback(({ section }: { section: Section }) => (
    <View style={styles.sectionHeader}>
      {section.kind === 'category' ? (
        <View style={[styles.categoryDot, { backgroundColor: section.color }]} />
      ) : (
        <Icon
          name={section.kind === 'cart' ? 'cart-outline' : 'bulb-outline'}
          size={16}
          color={section.kind === 'cart' ? colors.textSecondary : colors.warning}
        />
      )}
      <Text variant="bodyStrong" tone={section.kind === 'cart' ? 'secondary' : 'default'} accessibilityRole="header">
        {section.title}
      </Text>
    </View>
  ), [])

  const listIsEmpty = shoppingList.length === 0

  return (
    <Screen
      scroll={false}
      padded={false}
      footer={
        cartCount > 0 ? (
          <View style={styles.cartBar}>
            <Text variant="body" tone="secondary" style={styles.cartText}>
              {itemCount(cartCount)} in the cart
            </Text>
            <Button title="Add to pantry" icon="archive-outline" variant="secondary" onPress={openPutAway} />
          </View>
        ) : undefined
      }
    >
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.headerButtons}>
              {!listIsEmpty && (
                <IconButton icon="ellipsis-vertical" accessibilityLabel="List options" onPress={() => setListMenuOpen(true)} />
              )}
              <HeaderSettingsButton />
            </View>
          ),
        }}
      />

      <View style={styles.top}>
        <QuickAddBar inputRef={inputRef} />
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(row) => (row.type === 'item' ? row.item.id : `suggestion-${row.suggestion.name}`)}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        ItemSeparatorComponent={RowGap}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="cart-outline"
            title="Your shopping list is empty"
            message="Add items above or accept suggestions"
            action={{ label: 'Add an item', onPress: () => inputRef.current?.focus() }}
          />
        }
      />

      <Snackbar />

      <ItemMenuSheet
        visible={itemMenuOpen}
        item={menuItem}
        onClose={() => setItemMenuOpen(false)}
        onEdit={(item) => router.push({ pathname: '/shopping/edit', params: { id: item.id } })}
        onToggle={handleToggle}
        onRemove={removeItemWithUndo}
      />

      <ListMenuSheet
        visible={listMenuOpen}
        onClose={() => setListMenuOpen(false)}
        cartCount={cartCount}
        listCount={shoppingList.length}
        onPutAway={openPutAway}
        onClearCart={clearCart}
        onClearList={clearList}
      />
    </Screen>
  )
}

function RowGap() {
  return <View style={styles.rowGap} />
}

const styles = StyleSheet.create({
  headerButtons: { flexDirection: 'row', alignItems: 'center' },
  top: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing[3],
    paddingBottom: spacing[2],
    backgroundColor: colors.background,
  },
  // Room at the bottom so the message strip does not cover the last row
  listContent: { paddingHorizontal: screenPadding, paddingBottom: spacing[16] + spacing[4], flexGrow: 1 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingTop: spacing[4],
    paddingBottom: spacing[2],
  },
  categoryDot: { width: 14, height: 14, borderRadius: 3 },
  rowGap: { height: spacing[1.5] },
  cartBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[3] },
  cartText: { flex: 1 },
})
