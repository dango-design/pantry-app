// The "Running low" list under its summary tile: one line per product with why it is
// listed and an "Add to list" button. Ported from the web app's RunningLowSection.

import { useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { CATEGORY_TONES } from '@pantry/core/constants'
import { Button, Text, colors, spacing } from '@/ui'
import { StatusPill } from './StatusPill'
import type { ShowMessage } from './stockActions'
import type { LowRow } from './useRunningLowRows'
import { openStaple } from './format'

// Rows shown before "Show all"
const MAX_ROWS = 5

export function RunningLowList({ rows, onNotify }: { rows: LowRow[]; onNotify: ShowMessage }) {
  const [showAll, setShowAll] = useState(false)

  if (rows.length === 0) {
    return (
      <Text tone="secondary" style={styles.empty}>
        Nothing is out or running low.
      </Text>
    )
  }
  const visible = showAll ? rows : rows.slice(0, MAX_ROWS)

  const handleOpen = (row: LowRow) => {
    // A product with something left has a pantry row to show. A staple, or a product
    // with nothing left, opens the "Keep in stock" screen.
    if (!row.staple && row.itemId) router.push(`/pantry/item/${row.itemId}`)
    else openStaple(row.name)
  }

  const handleAdd = (row: LowRow) => {
    const staple = row.staple
    const { addShoppingItem, removeShoppingItem, updateStaple } = usePantryStore.getState()
    const listItem = addShoppingItem({
      shoppingListId: 'demo-list',
      name: row.name,
      quantity: row.quantity,
      quantityUnit: row.unit,
      category: row.category,
      isChecked: false,
      source: 'low_stock',
      priority: 'normal',
    })
    onNotify(`${row.name} added to your shopping list`, () => {
      removeShoppingItem(listItem.id)
      // Taking a low staple off the list marks it "not now". Put that mark back as it was.
      if (staple) updateStaple(staple.id, { skippedAt: staple.skippedAt })
    })
  }

  return (
    <View>
      {visible.map((row, index) => {
        const tone = CATEGORY_TONES[row.category] ?? CATEGORY_TONES.other
        return (
          <View key={row.key} style={[styles.row, index > 0 && styles.divider]}>
            <Pressable
              onPress={() => handleOpen(row)}
              accessibilityRole="button"
              accessibilityLabel={`${row.name}, ${row.detail}`}
              android_ripple={{ color: colors.ripple }}
              style={({ pressed }) => [styles.main, pressed && Platform.OS === 'ios' && styles.pressed]}
            >
              <View style={[styles.dot, { backgroundColor: tone.strip }]} />
              <View style={styles.text}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {row.name}
                </Text>
                <Text variant="caption" tone={row.reason === 'out' ? 'danger' : 'secondary'} numberOfLines={1}>
                  {row.detail}
                </Text>
              </View>
            </Pressable>
            {row.onList ? (
              <StatusPill tone="grey" text="On your list" />
            ) : (
              <Button
                title="Add to list"
                variant="secondary"
                size="sm"
                onPress={() => handleAdd(row)}
                accessibilityLabel={`Add ${row.name} to shopping list`}
              />
            )}
          </View>
        )
      })}
      {rows.length > MAX_ROWS ? (
        <Pressable
          onPress={() => setShowAll(!showAll)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showAll }}
          android_ripple={{ color: colors.ripple }}
          style={styles.more}
        >
          <Text variant="bodyStrong">{showAll ? 'Show fewer' : `Show all ${rows.length}`}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  empty: { paddingHorizontal: spacing[4], paddingVertical: spacing[4] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingRight: spacing[3] },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  main: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingLeft: spacing[4], paddingVertical: spacing[2] },
  pressed: { backgroundColor: colors.neutral[50] },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { flex: 1, gap: 1 },
  more: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
})
