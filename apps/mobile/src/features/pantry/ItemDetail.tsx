// One pantry item, ported from the web app's ItemDetailPage: how much is left across
// all batches, freshness, the item's details, the role in meals, servings, other
// batches, "Keep in stock", and the actions (used it all, used some, buy more, change
// the amount, still have it, edit, remove).

import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Stack, router, useFocusEffect } from 'expo-router'
import { emptyProduct, snapshotStock, usePantryStore } from '@pantry/data'
import { CATEGORIES, CATEGORY_TONES } from '@pantry/core/constants'
import { calculateFreshnessScore, formatExpirationText, getFreshnessLevel, FRESHNESS_COLORS } from '@pantry/core/freshness'
import { formatQuantity } from '@pantry/core/mealPlan'
import { describeRunOut, formatStockCount, getStock } from '@pantry/core/stock'
import { describeDailyUse, shownCount } from '@pantry/core/stockDisplay'
import { estimateServings, FOOD_ROLE_LABELS, getRole, getTouchedAt } from '@pantry/core/foodRoles'
import { toLocalDateString } from '@pantry/core/dates'
import type { FoodItem } from '@pantry/core'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  ListRow,
  OptionSheet,
  Screen,
  Snackbar,
  Text,
  TextField,
  colors,
  confirmDialog,
  describeDay,
  radii,
  showSnackbar,
  spacing,
} from '@/ui'
import { AmountSheet } from './AmountSheet'
import { capitalize, locationLabel, longDate, openStaple, ROLE_OPTIONS, stepFor } from './format'
import { stillHave } from './stockActions'
import { useAddToList } from './useAddToList'

const ADDED_VIA: Record<FoodItem['addedVia'], string> = {
  photo: 'Photo',
  receipt: 'Receipt',
  barcode: 'Barcode',
  manual: 'Typed in',
  voice: 'Voice',
}

export function ItemDetail({ id }: { id: string }) {
  const inventory = usePantryStore((state) => state.inventory)
  const staples = usePantryStore((state) => state.staples)
  const item = inventory.find((row) => row.id === id)

  const [sheet, setSheet] = useState<'use' | 'amount' | 'role' | null>(null)

  // True after the product was used up here. The screen then goes back when the
  // message closes, unless Undo brought the product back. It waits so that Undo can
  // still be tapped. It only goes back while this screen is the one in front: the
  // message stays up if the person leaves first.
  const usedUpHere = useRef(false)
  const focused = useRef(false)
  useFocusEffect(
    useCallback(() => {
      focused.current = true
      return () => {
        focused.current = false
      }
    }, [])
  )
  const afterMessage = useCallback(() => {
    if (!usedUpHere.current) return
    usedUpHere.current = false
    if (!focused.current) return
    const current = usePantryStore.getState()
    const row = current.inventory.find((i) => i.id === id)
    if (!row || shownCount(getStock(row.name, current.inventory, current.staples)) <= 0) router.back()
  }, [id])
  const notify = useCallback(
    (text: string, undo?: () => void, usedUp = false) => {
      if (usedUp) usedUpHere.current = true
      showSnackbar(text, { undo, onHide: afterMessage })
    },
    [afterMessage]
  )

  // "Buy more" asks first when the product is still in stock. Only "I'm out of it" empties the pantry.
  const { requestAdd, sheet: addToListSheet } = useAddToList(({ message: text, undo, usedUp }) => notify(text, undo, usedUp))

  if (!item) {
    return (
      <Screen>
        <EmptyState icon="cube-outline" title="Item not found" message="It may have been removed on another device." action={{ label: 'Back to pantry', onPress: () => router.back() }} />
      </Screen>
    )
  }

  const category = CATEGORIES[item.category] ?? CATEGORIES.other
  const tone = CATEGORY_TONES[item.category] ?? CATEGORY_TONES.other
  const freshnessLevel = getFreshnessLevel(item.expirationDate)
  const freshnessColor = FRESHNESS_COLORS[freshnessLevel]
  const freshnessScore = calculateFreshnessScore(item.purchaseDate, item.expirationDate)

  // The product this row belongs to: the count across all of its rows. For a staple
  // the count is the estimate, not the quantity stored on the rows.
  const stock = getStock(item.name, inventory, staples)
  const staple = stock.staple
  const available = shownCount(stock)
  const otherRows = stock.items.filter((row) => row.id !== item.id)
  const runOut = describeRunOut(stock)

  const handleUsedAll = () => {
    const restore = snapshotStock(item.name)
    emptyProduct(item.name)
    notify(`${item.name} removed from pantry`, restore, true)
  }

  const handleUseSome = (amount: number) => {
    setSheet(null)
    const restore = snapshotStock(item.name)
    usePantryStore.getState().adjustStock(item.name, -amount)
    if (available - amount <= 0) {
      notify(`${item.name} used up`, restore, true)
    } else {
      notify(`Used ${formatQuantity(amount, stock.unit)} ${item.name}`, restore)
    }
  }

  const handleSetAmount = (amount: number) => {
    setSheet(null)
    const restore = snapshotStock(item.name)
    usePantryStore.getState().setStock(item.name, amount)
    notify(`${item.name} set to ${formatQuantity(amount, stock.unit)}`, restore, amount <= 0)
  }

  const handleRemove = async () => {
    const confirmed = await confirmDialog({
      title: `Remove ${item.name}?`,
      message: 'This removes this batch from your pantry. You cannot undo it.',
      confirmLabel: 'Remove',
      destructive: true,
    })
    if (!confirmed) return
    usePantryStore.getState().deleteItem(item.id)
    showSnackbar(`${item.name} removed`)
    router.back()
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton icon="create-outline" accessibilityLabel="Edit item" onPress={() => router.push({ pathname: '/pantry/add', params: { id: item.id } })} />
          ),
        }}
      />
      <Screen refreshable={false}>
        {/* Name, amount and freshness */}
        <Card style={styles.mainCard}>
          <View style={[styles.strip, { backgroundColor: tone.strip }]} />
          <View style={styles.mainText}>
            <Text variant="heading">{item.name}</Text>
            {item.brand ? <Text tone="secondary">{item.brand}</Text> : null}
            <Text>
              {available > 0 ? `${formatStockCount(stock)} left` : 'None left'}
              {stock.items.length > 1 ? ` in ${stock.items.length} batches` : ''}
            </Text>
            <Text style={{ color: freshnessColor }}>
              {formatExpirationText(item.expirationDate) === 'Expired' ? 'Expired' : `Use by ${longDate(item.expirationDate)} (${describeDay(item.expirationDate)})`}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${freshnessScore}%`, backgroundColor: freshnessColor }]} />
            </View>
            <Text variant="caption" tone="secondary">
              {freshnessScore}% freshness remaining
            </Text>
          </View>
        </Card>

        {/* The common actions first */}
        <Button title="Used it all" icon="checkmark-done-outline" size="lg" fullWidth disabled={stock.items.length === 0} onPress={handleUsedAll} />
        <View style={styles.pair}>
          <Button title="Used some" icon="remove-circle-outline" variant="secondary" size="lg" fullWidth style={styles.half} disabled={available <= 0} onPress={() => setSheet('use')} />
          <Button title="Buy more" icon="cart-outline" variant="secondary" size="lg" fullWidth style={styles.half} onPress={() => requestAdd(item)} />
        </View>

        {/* Keep in stock: the staple's settings, or an offer to make it one */}
        <Card padded={false}>
          <ListRow
            icon="repeat-outline"
            title="Keep in stock"
            subtitle={
              staple
                ? [
                    `Keep at least ${formatQuantity(staple.minQuantity, staple.unit)} · Buy ${formatQuantity(staple.buyQuantity, staple.unit)} at a time`,
                    stock.dailyUse !== undefined ? `${describeDailyUse(stock.dailyUse, stock.unit)}${runOut ? ` · ${runOut}` : ''}` : null,
                  ]
                    .filter(Boolean)
                    .join('\n')
                : 'Get a warning before you run out'
            }
            right={
              staple && stock.status !== 'ok' ? (
                <Badge label={stock.status === 'out' ? 'Out' : 'Running low'} tone={stock.status === 'out' ? 'danger' : 'warning'} />
              ) : undefined
            }
            chevron
            onPress={() => openStaple(item.name)}
          />
        </Card>

        {/* Details */}
        <Card padded={false}>
          <ListRow icon="pricetag-outline" title="Category" value={category.label} />
          <ListRow icon="location-outline" title="Location" value={locationLabel(item.storageLocation)} divider />
          <ListRow
            icon="restaurant-outline"
            title="Role in meals"
            subtitle={item.roleSource !== 'manual' ? 'Guessed from the name. Change it if it’s wrong.' : undefined}
            value={FOOD_ROLE_LABELS[getRole(item)]}
            onPress={() => setSheet('role')}
            chevron
            divider
          />
          <ListRow
            icon="swap-vertical-outline"
            title="Change amount"
            subtitle="When the number above is wrong"
            value={formatStockCount(stock)}
            onPress={() => setSheet('amount')}
            chevron
            divider
          />
          <View style={styles.divider}>
            <ServingsField item={item} onSave={(servings) => usePantryStore.getState().updateItem(item.id, { servings })} />
          </View>
        </Card>

        <Card style={styles.facts}>
          <Fact label="Purchased" value={longDate(item.purchaseDate)} />
          <Fact label="Expires" value={longDate(item.expirationDate)} />
          <Fact label="Added via" value={ADDED_VIA[item.addedVia] ?? item.addedVia} />
          <Fact label="Last used or checked" value={capitalize(describeDay(toLocalDateString(getTouchedAt(item))))} />
          {item.gtin ? <Fact label="Barcode" value={item.gtin} /> : null}
          {item.notes ? (
            <View style={styles.notes}>
              <Text variant="caption" tone="secondary">
                Notes
              </Text>
              <Text>{item.notes}</Text>
            </View>
          ) : null}
        </Card>

        {/* Other rows of the same product */}
        {otherRows.length > 0 ? (
          <Card padded={false}>
            <Text variant="label" tone="secondary" style={styles.cardLabel}>
              Other batches
            </Text>
            {otherRows.map((row) => (
              <ListRow
                key={row.id}
                divider
                // An estimate covers the whole product, so the amount on one row would not add up
                title={`${stock.isEstimate ? '' : `${formatQuantity(row.quantity, row.quantityUnit)} · `}Bought ${longDate(row.purchaseDate)}`}
                subtitle={`Expires ${longDate(row.expirationDate)}`}
                onPress={() => router.push(`/pantry/item/${row.id}`)}
              />
            ))}
          </Card>
        ) : null}

        <Button title="Still have it" icon="hand-left-outline" variant="ghost" fullWidth onPress={() => stillHave(item.name, notify)} />
        <Button title="Remove from pantry" icon="trash-outline" variant="ghost" fullWidth onPress={handleRemove} />
      </Screen>

      <Snackbar />

      {sheet === 'use' ? (
        <AmountSheet
          title="Used some"
          message={`How much ${item.name} did you use?`}
          unit={stock.unit}
          initial={Math.min(stepFor(stock.unit), available)}
          min={Math.min(stepFor(stock.unit), available)}
          max={available}
          describe={(amount) => `${formatQuantity(Math.max(0, available - amount), stock.unit)} will remain`}
          confirmLabel={(amount) => `Use ${formatQuantity(amount, stock.unit)}`}
          onConfirm={handleUseSome}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'amount' ? (
        <AmountSheet
          title="How much is left?"
          message={stock.isEstimate ? 'The app estimated this. Set what you really have.' : 'Set what you really have.'}
          unit={stock.unit}
          initial={available}
          min={0}
          max={Math.max(9999, available)}
          confirmLabel={(amount) => `Set to ${formatQuantity(amount, stock.unit)}`}
          onConfirm={handleSetAmount}
          onClose={() => setSheet(null)}
        />
      ) : null}
      <OptionSheet
        visible={sheet === 'role'}
        title="Role in meals"
        options={ROLE_OPTIONS}
        value={getRole(item)}
        onSelect={(role) => usePantryStore.getState().setProductRole(item.name, role)}
        onClose={() => setSheet(null)}
      />
      {addToListSheet}
    </View>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text tone="secondary">{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  )
}

/**
 * Servings left in this batch. Empty means "use the estimate", which shows as the
 * placeholder. A typed number is saved when the field loses focus.
 */
function ServingsField({ item, onSave }: { item: FoodItem; onSave: (servings: number | undefined) => void }) {
  const estimate = estimateServings({ ...item, servings: undefined })
  const typed = item.servings
  const [draft, setDraft] = useState(typed === undefined ? '' : String(typed))

  // The store scales a typed number when the amount changes, so follow it
  useEffect(() => {
    setDraft(typed === undefined ? '' : String(typed))
  }, [typed])

  const save = () => {
    const text = draft.trim().replace(',', '.')
    if (text === '') {
      if (typed !== undefined) onSave(undefined)
      return
    }
    const value = Number(text)
    if (!Number.isFinite(value) || value < 0) {
      setDraft(typed === undefined ? '' : String(typed))
      return
    }
    const rounded = Math.round(value * 10) / 10
    if (rounded !== typed) onSave(rounded)
  }

  return (
    <View style={styles.servings}>
      <View style={styles.servingsRow}>
        <View style={styles.servingsField}>
          <TextField
            label="Servings left"
            value={draft}
            onChangeText={setDraft}
            onBlur={save}
            onSubmitEditing={save}
            keyboardType="decimal-pad"
            returnKeyType="done"
            placeholder={`About ${estimate}`}
            hint={typed === undefined ? 'Estimated from the amount. Type a number to set it.' : 'Set by you.'}
          />
        </View>
        {typed !== undefined ? (
          <Button
            title={`Use estimate (${estimate})`}
            variant="ghost"
            size="sm"
            onPress={() => {
              setDraft('')
              onSave(undefined)
            }}
          />
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  mainCard: { flexDirection: 'row', gap: spacing[3] },
  strip: { width: 6, borderRadius: 3, alignSelf: 'stretch' },
  mainText: { flex: 1, gap: spacing[1] },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.neutral[100], marginTop: spacing[1] },
  fill: { height: '100%', borderRadius: 4 },
  pair: { flexDirection: 'row', gap: spacing[2] },
  half: { flex: 1 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  facts: { gap: spacing[2] },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing[3] },
  factValue: { flexShrink: 1, textAlign: 'right' },
  notes: { gap: 2, paddingTop: spacing[2], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  cardLabel: { paddingHorizontal: spacing[4], paddingTop: spacing[3], paddingBottom: spacing[1] },
  servings: { padding: spacing[4], borderRadius: radii.lg },
  servingsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2] },
  servingsField: { flex: 1 },
})
