// Add a pantry item, or edit one, ported from the web app's AddItemPage.
//
// Typing a name fills in category, place, unit, amount, brand, role and the expiry
// date from what the household bought before or from the food table. Fields the
// person set by hand keep their value. A barcode (scanned here, or passed in as
// ?gtin= from the Check tab) fills in the name, brand and category and is saved with
// the item. Photo and receipt reading open the review screen.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, StyleSheet, Switch, View } from 'react-native'
import { Stack, router, useFocusEffect } from 'expo-router'
import {
  DEMO_HOUSEHOLD,
  DEMO_USER,
  emptyProduct,
  recordsForGtin,
  snapshotStock,
  useAllergyStore,
  useDataMode,
  usePantryStore,
} from '@pantry/data'
import { todayDateString } from '@pantry/core/dates'
import { calculateFreshnessScore } from '@pantry/core/freshness'
import { getDefaultStorageLocation } from '@pantry/core/foodDatabase'
import { getRole } from '@pantry/core/foodRoles'
import { describeExpiry, estimateExpiry, guessItem, type ExpiryEstimate } from '@pantry/core/itemDefaults'
import { getProductMemory, getStock, productKey } from '@pantry/core/stock'
import { describeItem, getSuggestions, parseQuickAdd } from '@pantry/core/quickAdd'
import type { FoodCategory, FoodRole, QuantityUnit, StorageLocation } from '@pantry/core'
import {
  Button,
  Card,
  Chip,
  DateField,
  EmptyState,
  Icon,
  Notice,
  Screen,
  SelectField,
  Snackbar,
  Text,
  TextField,
  colors,
  radii,
  showSnackbar,
  spacing,
} from '@/ui'
import { CATEGORY_OPTIONS, STORAGE_OPTIONS, UNIT_OPTIONS } from '@/foodOptions'
import { describeProductStock, EXPIRY_CHOICES, PAST_CHOICES, ROLE_OPTIONS } from './format'
import { takeScan, type ScanResult } from './handoff'
import { fillFromScan, scanFromEdgeFunction, scanFromRecords, startImageAdd } from './smartAdd'

// Commonly added items, offered when the name is empty (as on the web app)
const QUICK_ADD_ITEMS = ['Almond Milk', 'Banana', 'Eggs', 'Bread', 'Chicken Breast', 'Avocado', 'Greek Yogurt', 'Spinach']

// Fields the person can set by hand. Once set, guessing from the name leaves them alone.
type GuessedField = 'category' | 'storage' | 'unit' | 'quantity' | 'brand' | 'role'

interface AddItemFormProps {
  /** Edit this item instead of adding one */
  id?: string
  /** A 14-digit GTIN from the Check tab's "Add to pantry" */
  gtin?: string
  /** 'barcode' opens the scanner straight away */
  mode?: string
}

export function AddItemForm({ id, gtin, mode }: AddItemFormProps) {
  const inventory = usePantryStore((state) => state.inventory)
  const staples = usePantryStore((state) => state.staples)
  const shoppingList = usePantryStore((state) => state.shoppingList)
  const cloud = useDataMode() === 'cloud'
  const isEditing = id !== undefined
  const editingItem = isEditing ? inventory.find((item) => item.id === id) : undefined

  // What the household bought before: a known name gets what was saved last time
  const memory = useMemo(() => getProductMemory(inventory, staples), [inventory, staples])
  const memoryRef = useRef(memory)
  useEffect(() => {
    memoryRef.current = memory
  }, [memory])


  // Form state
  const [name, setName] = useState(editingItem?.name ?? '')
  const [brand, setBrand] = useState(editingItem?.brand ?? '')
  // Kept as text so values like "0.5" can be typed
  const [quantity, setQuantity] = useState(String(editingItem?.quantity ?? 1))
  const [unit, setUnit] = useState<QuantityUnit>(editingItem?.quantityUnit ?? 'count')
  const [category, setCategory] = useState<FoodCategory>(editingItem?.category ?? 'other')
  const [storageLocation, setStorageLocation] = useState<StorageLocation>(editingItem?.storageLocation ?? 'refrigerator')
  const [role, setRole] = useState<FoodRole>(() => (editingItem ? getRole(editingItem) : guessItem('', memory).role))
  const [purchaseDate, setPurchaseDate] = useState(editingItem?.purchaseDate ?? todayDateString())
  const [estimate, setEstimate] = useState<ExpiryEstimate | null>(() =>
    editingItem ? null : estimateExpiry('', 'other', 'refrigerator', todayDateString())
  )
  const [expirationDate, setExpirationDate] = useState(editingItem?.expirationDate ?? estimate?.date ?? todayDateString())
  const [isEstimated, setIsEstimated] = useState(editingItem ? editingItem.expirationSource === 'calculated' : true)
  const [notes, setNotes] = useState(editingItem?.notes ?? '')
  const touched = useRef(new Set<GuessedField>())

  // Barcode state. scannedGtin is set when a new item comes from a barcode.
  const [scannedGtin, setScannedGtin] = useState<string | null>(null)
  const [lookupNote, setLookupNote] = useState<string | null>(null)
  // The name a barcode filled in. The name autofill leaves it alone: the product's own
  // labels already chose its category, which beats a guess from the words in its name.
  const barcodeName = useRef<string | null>(null)

  // Suggestions show while typing, and hide once one is picked
  const [nameFocused, setNameFocused] = useState(false)
  const [pickedName, setPickedName] = useState<string | null>(null)
  // "The old one is used up": empty the product before adding the new batch
  const [replaceOld, setReplaceOld] = useState(false)

  const quantityValue = Number(quantity.replace(',', '.'))
  const quantityError = quantity.trim() !== '' && !(quantityValue > 0) ? 'Enter more than 0' : null
  const isValid = name.trim() !== '' && quantityValue > 0 && purchaseDate !== '' && expirationDate !== ''

  // Keep an estimated expiration in step with name, category, place and purchase date
  const updateEstimate = (updates: { name?: string; category?: FoodCategory; storageLocation?: StorageLocation; purchaseDate?: string }, force = false) => {
    if (!isEstimated && !force) return
    const next = estimateExpiry(
      updates.name ?? name,
      updates.category ?? category,
      updates.storageLocation ?? storageLocation,
      updates.purchaseDate ?? purchaseDate,
      memory
    )
    setExpirationDate(next.date)
    setEstimate(next)
  }

  // A new name fills in the rest of the form, except fields set by hand. Not when
  // editing: fixing a typo should not reset the item's amount and dates.
  const changeName = (text: string) => {
    setName(text)
    setPickedName(null)
    if (isEditing || !text.trim() || text === barcodeName.current) return

    const guess = guessItem(text, memory)
    const keep = touched.current
    const nextCategory = keep.has('category') ? category : guess.category
    const nextLocation = keep.has('storage')
      ? storageLocation
      : keep.has('category') ? getDefaultStorageLocation(text, nextCategory) : guess.storageLocation

    setCategory(nextCategory)
    setStorageLocation(nextLocation)
    if (!keep.has('unit')) setUnit(guess.unit)
    if (!keep.has('quantity')) setQuantity(String(guess.quantity))
    if (!keep.has('brand')) setBrand(guess.brand ?? '')
    if (!keep.has('role')) setRole(guess.role)
    updateEstimate({ name: text, category: nextCategory, storageLocation: nextLocation })
  }

  // Fill the form from a barcode result
  const applyScan = useCallback((scan: ScanResult) => {
    setScannedGtin(scan.gtin)
    const today = todayDateString()
    const fill = fillFromScan(scan, memoryRef.current, today)
    if (!fill) {
      setLookupNote('No product name for this barcode. Type the name; the barcode is saved with the item.')
      return
    }
    setLookupNote(null)
    barcodeName.current = fill.name
    // These come from the product, so editing its name keeps them
    for (const field of ['category', 'storage', 'brand'] as const) touched.current.add(field)
    setName(fill.name)
    setPickedName(fill.name)
    setBrand(fill.brand)
    setCategory(fill.category)
    setStorageLocation(fill.storageLocation)
    setRole(guessItem(fill.name, memoryRef.current).role)
    setPurchaseDate(today)
    setIsEstimated(true)
    setExpirationDate(fill.expirationDate)
    setEstimate(estimateExpiry(fill.name, fill.category, fill.storageLocation, today, memoryRef.current))
  }, [])

  // ?gtin= from the Check tab: use what its lookup cached, else ask the Edge Function when signed in
  const gtinHandled = useRef(false)
  useEffect(() => {
    if (!gtin || isEditing || gtinHandled.current) return
    gtinHandled.current = true
    const fromCache = scanFromRecords(gtin, recordsForGtin(useAllergyStore.getState().products, gtin))
    if (fromCache.name || !cloud) {
      if (fromCache.name) applyScan(fromCache)
      else {
        setScannedGtin(gtin)
        setLookupNote('Type the name; the barcode is saved with the item.')
      }
      return
    }
    setScannedGtin(gtin)
    setLookupNote('Looking up the barcode…')
    let active = true
    scanFromEdgeFunction(gtin).then((scan) => {
      if (active) applyScan(scan)
    })
    return () => {
      active = false
    }
  }, [gtin, isEditing, cloud, applyScan])

  // ?mode=barcode: open the scanner once, straight away
  const scannerOpened = useRef(false)
  useEffect(() => {
    if (mode !== 'barcode' || isEditing || scannerOpened.current) return
    scannerOpened.current = true
    router.push('/pantry/scan')
  }, [mode, isEditing])

  // Coming back from the scanner
  useFocusEffect(
    useCallback(() => {
      const scan = takeScan()
      if (scan) applyScan(scan)
    }, [applyScan])
  )

  // Products matching the typed name, from the household's history and the food table
  const suggestions = useMemo(() => {
    if (isEditing || !nameFocused || !name.trim() || pickedName === name) return []
    const found = getSuggestions(name, memory, staples, shoppingList, new Date(), 5)
    // Nothing to suggest when the name already is the only match
    return found.length === 1 && productKey(found[0].name) === productKey(name) ? [] : found
  }, [isEditing, nameFocused, name, pickedName, memory, staples, shoppingList])

  // Personalized quick adds: the most added items, then common ones
  const quickAdds = useMemo(() => {
    const counts = new Map<string, { name: string; count: number }>()
    for (const item of inventory) {
      const key = productKey(item.name)
      const entry = counts.get(key)
      if (entry) entry.count++
      else counts.set(key, { name: item.name, count: 1 })
    }
    const frequent = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 4).map((entry) => entry.name)
    const seen = new Set<string>()
    return [...frequent, ...QUICK_ADD_ITEMS]
      .filter((item) => {
        const key = productKey(item)
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
      .slice(0, 8)
  }, [inventory])

  // "You still have …" for a new item whose product is already in stock
  const inStock = useMemo(() => {
    if (isEditing || !name.trim()) return null
    const stock = getStock(name, inventory, staples)
    return stock.items.length > 0 ? stock : null
  }, [isEditing, name, inventory, staples])

  const resetForm = () => {
    touched.current = new Set()
    barcodeName.current = null
    const today = todayDateString()
    const fresh = estimateExpiry('', 'other', 'refrigerator', today, memory)
    setName('')
    setBrand('')
    setQuantity('1')
    setUnit('count')
    setCategory('other')
    setStorageLocation('refrigerator')
    setRole(guessItem('', memory).role)
    setPurchaseDate(today)
    setEstimate(fresh)
    setExpirationDate(fresh.date)
    setIsEstimated(true)
    setNotes('')
    setScannedGtin(null)
    setLookupNote(null)
    setPickedName(null)
    setReplaceOld(false)
  }

  const handleSave = (addAnother: boolean) => {
    if (!isValid) return
    const { addItem, updateItem, deleteItem } = usePantryStore.getState()
    const freshnessScore = calculateFreshnessScore(purchaseDate, expirationDate)
    const trimmedName = name.trim()

    if (editingItem) {
      const expirationChanged = expirationDate !== editingItem.expirationDate
      updateItem(editingItem.id, {
        name: trimmedName,
        brand: brand.trim() || undefined,
        category,
        quantity: quantityValue,
        quantityUnit: unit,
        // A new unit makes the old starting amount meaningless; more than the
        // starting amount means more was bought than first recorded
        originalQuantity: unit !== editingItem.quantityUnit ? quantityValue : Math.max(editingItem.originalQuantity, quantityValue),
        storageLocation,
        purchaseDate,
        expirationDate,
        expirationSource: expirationChanged ? (isEstimated ? 'calculated' : 'manual') : editingItem.expirationSource,
        freshnessScore,
        notes: notes.trim() || undefined,
        ...(touched.current.has('role') ? { role } : {}),
      })
      router.back()
      return
    }

    // Remember the product first, so undo puts back exactly what was there
    const restore = snapshotStock(trimmedName)
    if (replaceOld && inStock) emptyProduct(trimmedName)
    const added = addItem({
      householdId: DEMO_HOUSEHOLD.id,
      name: trimmedName,
      brand: brand.trim() || undefined,
      category,
      quantity: quantityValue,
      quantityUnit: unit,
      originalQuantity: quantityValue,
      storageLocation,
      purchaseDate,
      expirationDate,
      expirationSource: isEstimated ? 'calculated' : 'manual',
      freshnessScore,
      notes: notes.trim() || undefined,
      tags: [],
      addedBy: DEMO_USER.id,
      addedVia: scannedGtin ? 'barcode' : 'manual',
      ...(scannedGtin ? { gtin: scannedGtin, barcode: scannedGtin } : {}),
      // A role picked by hand is a person's choice. Otherwise the store guesses it.
      ...(touched.current.has('role') ? { role, roleSource: 'manual' as const } : {}),
      status: 'active',
    })
    const undo = () => {
      deleteItem(added.id)
      restore()
    }
    const text = `${describeItem({ name: added.name, category, quantity: quantityValue, unit })} added to your pantry`
    if (addAnother) {
      resetForm()
      showSnackbar(text, { undo })
    } else {
      showSnackbar(text, { undo })
      router.back()
    }
  }

  if (isEditing && !editingItem) {
    return (
      <Screen>
        <EmptyState icon="cube-outline" title="Item not found" message="It may have been removed on another device." action={{ label: 'Back', onPress: () => router.back() }} />
      </Screen>
    )
  }

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ title: isEditing ? 'Edit item' : 'Add item' }} />
      <Screen
        refreshable={false}
        footer={
          isEditing ? (
            <Button title="Save" size="lg" fullWidth disabled={!isValid} onPress={() => handleSave(false)} />
          ) : (
            <View style={styles.footerRow}>
              <Button title="Save, add another" variant="secondary" size="lg" fullWidth style={styles.flex} disabled={!isValid} onPress={() => handleSave(true)} />
              <Button title="Save" size="lg" fullWidth style={styles.flex} disabled={!isValid} onPress={() => handleSave(false)} />
            </View>
          )
        }
      >
        {/* Barcode, photo and receipt */}
        {!isEditing ? (
          <View style={styles.smart}>
            <View style={styles.smartRow}>
              <SmartButton icon="barcode-outline" label="Barcode" onPress={() => router.push('/pantry/scan')} />
              {cloud ? (
                <>
                  <SmartButton icon="camera-outline" label="Photo" onPress={() => startImageAdd('photo')} />
                  <SmartButton icon="receipt-outline" label="Receipt" onPress={() => startImageAdd('receipt')} />
                </>
              ) : null}
            </View>
            {!cloud ? (
              <Text variant="caption" tone="secondary">
                Reading a photo or a receipt needs an account.
              </Text>
            ) : null}
          </View>
        ) : null}

        {scannedGtin && !isEditing ? (
          <Notice tone={lookupNote ? 'info' : 'success'} message={lookupNote ?? `Filled in from barcode ${scannedGtin}. Check the details.`} />
        ) : null}

        {/* Name, with suggestions while typing */}
        <View style={styles.nameBlock}>
          <TextField
            label="Name of item"
            value={name}
            onChangeText={changeName}
            onFocus={() => setNameFocused(true)}
            onBlur={() => setNameFocused(false)}
            placeholder="e.g. Chicken Breast"
            autoCapitalize="words"
            autoFocus={!isEditing && !gtin && mode !== 'barcode'}
            returnKeyType="done"
          />
          {suggestions.length > 0 ? (
            <Card padded={false}>
              {suggestions.map((suggestion, index) => (
                <Pressable
                  key={suggestion.key}
                  onPress={() => {
                    changeName(suggestion.name)
                    // A quantity typed with the name ("3 eggs") counts as set by hand
                    if (parseQuickAdd(name).quantity !== undefined && suggestion.quantity !== undefined) {
                      touched.current.add('quantity')
                      setQuantity(String(suggestion.quantity))
                      if (suggestion.unit) {
                        touched.current.add('unit')
                        setUnit(suggestion.unit)
                      }
                    }
                    setPickedName(suggestion.name)
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${suggestion.name}`}
                  android_ripple={{ color: colors.ripple }}
                  style={[styles.suggestion, index > 0 && styles.suggestionDivider]}
                >
                  <Icon name={suggestion.source === 'bought' ? 'time-outline' : 'search-outline'} size={16} color={colors.textSecondary} />
                  <Text style={styles.flex} numberOfLines={1}>
                    {suggestion.name}
                  </Text>
                  {suggestion.source === 'bought' ? (
                    <Text variant="caption" tone="secondary">
                      bought before
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </Card>
          ) : null}
        </View>

        {!isEditing && !name.trim() ? (
          <View style={styles.quick}>
            <Text variant="caption" tone="secondary">
              Quick add
            </Text>
            <View style={styles.chips}>
              {quickAdds.map((item) => (
                <Chip
                  key={item}
                  label={item}
                  onPress={() => {
                    changeName(item)
                    setPickedName(item)
                  }}
                />
              ))}
            </View>
          </View>
        ) : null}

        {/* Already in the pantry */}
        {inStock ? (
          <Card style={styles.inStock}>
            <Text variant="bodyStrong">You still have {inStock.name}</Text>
            {describeProductStock(inStock) ? <Text tone="secondary">{describeProductStock(inStock)}</Text> : null}
            <View style={styles.switchRow}>
              <Text style={styles.flex}>The old one is used up</Text>
              <Switch
                value={replaceOld}
                onValueChange={setReplaceOld}
                accessibilityLabel="The old one is used up"
                trackColor={{ true: colors.primary, false: colors.neutral[300] }}
                thumbColor={colors.surface}
              />
            </View>
            <Text variant="caption" tone="secondary">
              {replaceOld ? 'Saving marks what you had as used up, then adds this.' : 'Saving adds this as a new batch next to what you have.'}
            </Text>
          </Card>
        ) : null}

        <TextField
          label="Brand"
          value={brand}
          onChangeText={(text) => {
            touched.current.add('brand')
            setBrand(text)
          }}
          placeholder="Optional"
        />

        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField
              label="Amount"
              value={quantity}
              onChangeText={(text) => {
                touched.current.add('quantity')
                setQuantity(text)
              }}
              keyboardType="decimal-pad"
              error={quantityError}
            />
          </View>
          <View style={styles.flex}>
            <SelectField
              label="Unit"
              value={unit}
              options={UNIT_OPTIONS}
              onChange={(next) => {
                touched.current.add('unit')
                setUnit(next)
              }}
            />
          </View>
        </View>

        <SelectField
          label="Category"
          value={category}
          options={CATEGORY_OPTIONS}
          onChange={(next) => {
            touched.current.add('category')
            setCategory(next)
            // Frozen goes in the freezer, unless the person already picked a place
            const nextLocation = touched.current.has('storage') ? storageLocation : getDefaultStorageLocation(name, next)
            setStorageLocation(nextLocation)
            if (!touched.current.has('role')) setRole(guessItem(name, memory).role)
            updateEstimate({ category: next, storageLocation: nextLocation })
          }}
        />

        <SelectField
          label="Location"
          value={storageLocation}
          options={STORAGE_OPTIONS}
          onChange={(next) => {
            touched.current.add('storage')
            setStorageLocation(next)
            updateEstimate({ storageLocation: next })
          }}
        />

        <SelectField
          label="Role in meals"
          value={role}
          options={ROLE_OPTIONS}
          hint={touched.current.has('role') || (isEditing && editingItem?.roleSource === 'manual') ? undefined : 'Guessed from the name. Change it if it’s wrong.'}
          onChange={(next) => {
            touched.current.add('role')
            setRole(next)
          }}
        />

        <DateField
          label="Expiration date"
          value={expirationDate}
          quickChoices={EXPIRY_CHOICES}
          onChange={(date) => {
            setExpirationDate(date)
            setIsEstimated(false)
          }}
          hint={isEstimated ? (estimate ? describeExpiry(estimate) : 'Estimated from the type of food and where it is kept') : undefined}
        />
        {!isEstimated ? (
          <Button
            title="Use the estimate instead"
            variant="ghost"
            size="sm"
            onPress={() => {
              setIsEstimated(true)
              updateEstimate({}, true)
            }}
          />
        ) : null}

        <DateField
          label="Purchase date"
          value={purchaseDate}
          quickChoices={PAST_CHOICES}
          onChange={(date) => {
            setPurchaseDate(date)
            updateEstimate({ purchaseDate: date })
          }}
        />

        <TextField label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional" multiline />
      </Screen>
      <Snackbar bottomOffset={80} />
    </View>
  )
}

function SmartButton({ icon, label, onPress }: { icon: 'barcode-outline' | 'camera-outline' | 'receipt-outline'; label: string; onPress: () => void }) {
  return (
    <View style={styles.smartClip}>
      <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: colors.ripple }} style={styles.smartButton}>
        <Icon name={icon} size={20} color={colors.primary} />
        <Text variant="bodyStrong">{label}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footerRow: { flexDirection: 'row', gap: spacing[2] },
  smart: { gap: spacing[1.5] },
  smartRow: { flexDirection: 'row', gap: spacing[2] },
  smartClip: { flex: 1, borderRadius: radii.xl, overflow: 'hidden', backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primaryMuted },
  smartButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  nameBlock: { gap: spacing[1.5] },
  suggestion: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingHorizontal: spacing[3] },
  suggestionDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  quick: { gap: spacing[1.5] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  inStock: { gap: spacing[1.5] },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 48 },
  row: { flexDirection: 'row', gap: spacing[3], alignItems: 'flex-start' },
})
