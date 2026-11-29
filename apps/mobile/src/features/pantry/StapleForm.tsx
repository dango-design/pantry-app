// "Keep in stock" settings for one product, ported from the web app's StapleSheet:
// how many to keep, how many to buy, how fast it gets used, and the place to correct
// the count when the estimate is wrong. Works for a product that is not a staple
// yet: saving makes it one. On the phone it is a full screen, so the number fields
// stay above the keyboard.

import { useState } from 'react'
import { StyleSheet, Switch, View } from 'react-native'
import { router } from 'expo-router'
import { restoreStaple, usePantryStore } from '@pantry/data'
import { QUANTITY_UNITS } from '@pantry/core/constants'
import { describeRunOut, formatStockCount, getDailyUse, getStock, learnDailyUse, productKey, roundStockCount } from '@pantry/core/stock'
import { describeDailyUse, shownCount } from '@pantry/core/stockDisplay'
import { convertQuantity, isDiscreteUnit } from '@pantry/core/units'
import type { FoodItem, QuantityUnit } from '@pantry/core'
import { Button, Card, IconButton, Screen, Text, TextField, colors, radii, showSnackbar, spacing } from '@/ui'

// A number typed into a field. Null when the field is empty or not a number 0 or above.
function parseAmount(text: string): number | null {
  if (text.trim() === '') return null
  const value = Number(text.replace(',', '.'))
  return Number.isFinite(value) && value >= 0 ? value : null
}

// How many separate days this product was bought on, counting only rows the daily use is worked out from
function countPurchases(rows: FoodItem[], unit: QuantityUnit): number {
  const dates = new Set<string>()
  for (const row of rows) {
    const amount = convertQuantity(row.originalQuantity, row.quantityUnit, unit)
    if (amount !== null && amount > 0) dates.add(row.purchaseDate)
  }
  return dates.size
}

export function StapleForm({ name }: { name: string }) {
  const inventory = usePantryStore((state) => state.inventory)
  const staples = usePantryStore((state) => state.staples)

  const stock = getStock(name, inventory, staples)
  const staple = stock.staple
  const unit = stock.unit
  const discrete = isDiscreteUnit(unit)
  const unitLabel = QUANTITY_UNITS[unit]?.shortLabel || ''
  const keyboard = discrete ? 'number-pad' : 'decimal-pad'

  const rows = inventory.filter((item) => productKey(item.name) === stock.key)
  const lastBought = [...rows].sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate))[0]

  // Daily use worked out from purchases. When there is one, the app uses it and ignores the typed number.
  const dailyUse = staple ? getDailyUse(staple, inventory) : undefined
  const learnedRate = staple
    ? dailyUse?.source === 'learned' ? dailyUse.rate : undefined
    : learnDailyUse(stock.name, inventory, unit)
  const purchases = countPurchases(rows, unit)

  // Starting values for a product that is not a staple yet: buy what was bought last
  // time, and warn at the last one (or the last quarter by weight or volume).
  const lastAmount = lastBought && convertQuantity(lastBought.originalQuantity, lastBought.quantityUnit, unit)
  const usualBuy = roundStockCount(lastAmount || shownCount(stock) || 1, unit) || 1
  const [minText, setMinText] = useState(() => String(staple?.minQuantity ?? (discrete ? 1 : roundStockCount(usualBuy / 4, unit))))
  const [buyText, setBuyText] = useState(() => String(staple?.buyQuantity ?? usualBuy))
  const [useText, setUseText] = useState(() => (staple?.dailyUse ? String(staple.dailyUse) : ''))
  const [autoAdd, setAutoAdd] = useState(() => staple?.autoAdd ?? true)
  const [leftText, setLeftText] = useState(() => String(shownCount(stock)))

  const minQuantity = parseAmount(minText)
  const buyQuantity = parseAmount(buyText)
  const typedUse = useText.trim() === '' ? 0 : parseAmount(useText)
  const left = parseAmount(leftText)

  const minError = minQuantity === null ? 'Enter 0 or more' : undefined
  const buyError = buyQuantity === null || buyQuantity <= 0 ? 'Enter more than 0' : undefined
  const useError = typedUse === null ? 'Enter a number, or leave it empty' : undefined
  const leftError = left === null ? 'Enter 0 or more' : undefined
  const canSave = !minError && !buyError && !useError && !leftError

  const stepLeft = (delta: number) => {
    const next = Math.max(0, (left ?? 0) + delta)
    setLeftText(String(roundStockCount(next, unit)))
  }

  const handleSave = () => {
    if (minQuantity === null || buyQuantity === null || typedUse === null || left === null) return
    const { addStaple, updateStaple, setStock } = usePantryStore.getState()

    const settings = {
      minQuantity,
      buyQuantity,
      dailyUse: typedUse > 0 ? typedUse : undefined,
      autoAdd,
    }
    if (staple) {
      updateStaple(staple.id, settings)
    } else {
      addStaple({ name: stock.name, category: stock.category, unit, ...settings })
    }

    // Make the pantry match "How many are left?". Read the store again first: a new
    // daily use changes the estimate, and the number in the field is the one the
    // person saw and agreed to. When they already match, leave the rows alone, so an
    // estimate nobody corrected is not recorded as a count.
    const count = roundStockCount(left, unit)
    const saved = usePantryStore.getState()
    if (shownCount(getStock(name, saved.inventory, saved.staples)) !== count) {
      setStock(name, count)
    }
    router.back()
  }

  // No question first: the screen below offers Undo
  const handleRemove = () => {
    if (!staple) return
    usePantryStore.getState().removeStaple(staple.id)
    showSnackbar(`Stopped keeping ${staple.name} in stock`, { undo: () => restoreStaple(staple) })
    router.back()
  }

  // "About 3 left", "12 left", "None left"
  const headline = shownCount(stock) > 0 ? `${formatStockCount(stock)} left` : 'None left'
  const runOut = describeRunOut(stock)

  return (
    <Screen
      refreshable={false}
      footer={<Button title={staple ? 'Save' : 'Keep in stock'} onPress={handleSave} disabled={!canSave} size="lg" fullWidth />}
    >
      <Text variant="heading">{stock.name}</Text>

      {/* What the app thinks is in the pantry now */}
      <View style={styles.summary}>
        <Text variant="subheading">
          {headline}
          {runOut ? <Text tone="secondary"> · {runOut}</Text> : null}
        </Text>
        {stock.isEstimate ? (
          <Text tone="secondary">This is an estimate from your last count and how much you use a day.</Text>
        ) : null}
      </View>

      {/* The count. Saving a different number corrects the estimate. */}
      <Card style={styles.card}>
        <Text variant="bodyStrong">How many are left?</Text>
        <View style={styles.leftRow}>
          <View style={styles.roundClip}>
            <IconButton icon="remove" accessibilityLabel="One less" onPress={() => stepLeft(-1)} disabled={(left ?? 0) <= 0} />
          </View>
          <View style={styles.leftField}>
            <TextField
              value={leftText}
              onChangeText={setLeftText}
              keyboardType={keyboard}
              accessibilityLabel="How many are left"
              style={styles.centered}
              error={leftError}
            />
          </View>
          <View style={styles.roundClip}>
            <IconButton icon="add" accessibilityLabel="One more" onPress={() => stepLeft(1)} />
          </View>
          {unitLabel ? <Text tone="secondary">{unitLabel}</Text> : null}
        </View>
        {!leftError ? <Text variant="caption" tone="secondary">Change this when the number above is wrong.</Text> : null}
      </Card>

      <Card style={styles.card}>
        <View style={styles.pair}>
          <View style={styles.half}>
            <TextField
              label="Keep at least"
              value={minText}
              onChangeText={setMinText}
              keyboardType={keyboard}
              error={minError}
              hint="Running low at this many"
            />
          </View>
          <View style={styles.half}>
            <TextField
              label="Buy this many"
              value={buyText}
              onChangeText={setBuyText}
              keyboardType={keyboard}
              error={buyError}
              hint="Goes on your shopping list"
            />
          </View>
        </View>

        {/* Daily use: typed by the person, or worked out from purchases when there are enough */}
        <TextField
          label={unitLabel ? `We use about this many ${unitLabel} a day` : 'We use about this many a day'}
          value={useText}
          onChangeText={setUseText}
          keyboardType="decimal-pad"
          placeholder="Not sure"
          error={useError}
          hint={
            learnedRate !== undefined
              ? undefined
              : 'Leave it empty if you are not sure. After 3 purchases the app works it out.'
          }
        />
        {!useError && learnedRate !== undefined ? (
          <View style={styles.learned}>
            <Text>
              {describeDailyUse(learnedRate, unit)}, worked out from your last {purchases} purchases. The app uses this in
              place of the number you type.
            </Text>
          </View>
        ) : null}
      </Card>

      {/* Auto-add switch. The whole row toggles it. */}
      <Card style={styles.switchCard}>
        <View style={styles.switchText}>
          <Text variant="bodyStrong">Add to the shopping list automatically</Text>
          <Text variant="caption" tone="secondary">
            When it is running low or out
          </Text>
        </View>
        <Switch
          value={autoAdd}
          onValueChange={setAutoAdd}
          accessibilityLabel="Add to the shopping list automatically"
          trackColor={{ true: colors.primary, false: colors.neutral[300] }}
          thumbColor={colors.surface}
        />
      </Card>

      {staple ? <Button title="Stop keeping in stock" variant="ghost" icon="close-circle-outline" onPress={handleRemove} fullWidth /> : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  summary: { backgroundColor: colors.primarySoft, borderRadius: radii.lg, padding: spacing[3], gap: 2 },
  card: { gap: spacing[3] },
  leftRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  roundClip: { borderRadius: 24, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primaryMuted },
  leftField: { width: 96 },
  centered: { textAlign: 'center', fontWeight: '600' },
  pair: { flexDirection: 'row', gap: spacing[3] },
  half: { flex: 1 },
  learned: { backgroundColor: colors.primarySoft, borderRadius: radii.lg, padding: spacing[3] },
  switchCard: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  switchText: { flex: 1, gap: 2 },
})
