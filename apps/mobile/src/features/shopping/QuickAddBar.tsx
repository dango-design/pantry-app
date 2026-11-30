// Puts an item on the shopping list in as few taps as possible. Ported from the web app's
// QuickAddToList.
//
// While the field is empty it offers the household's usual items as chips. While typing it
// suggests products bought before and generic food names. A quantity can be typed with the
// name ("2 milk", "chicken 3 lb"). Every typed add gets a heads-up first when the item is
// already on the list or at home; adding again (or "Add anyway") adds it.

import { useEffect, useMemo, useState, type ComponentRef, type Ref } from 'react'
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { usePantryStore } from '@pantry/data'
import { describeStock } from '@pantry/core/pantryMatch'
import {
  describeItem,
  describeStapleStock,
  findAtHome,
  formatItemQuantity,
  getSuggestions,
  getUsualItems,
  resolveQuickAdd,
  type QuickAddItem,
  type QuickAddSuggestion,
  type UsualItem,
} from '@pantry/core/quickAdd'
import { getProductMemory, isOnShoppingList } from '@pantry/core/stock'
import { Icon, Text, colors, fontSize, radii, spacing, touchTarget } from '@/ui'
import { hapticAdd } from './haptics'

// Shown under the field instead of adding right away. "Add anyway" adds the item the note is about.
type AddNote =
  | { kind: 'on_list'; item: QuickAddItem }
  | { kind: 'at_home'; item: QuickAddItem; name: string; detail: string }

interface QuickAddBarProps {
  inputRef?: Ref<ComponentRef<typeof TextInput>>
}

export function QuickAddBar({ inputRef }: QuickAddBarProps) {
  const inventory = usePantryStore((state) => state.inventory)
  const shoppingList = usePantryStore((state) => state.shoppingList)
  const staples = usePantryStore((state) => state.staples)
  const addShoppingItem = usePantryStore((state) => state.addShoppingItem)

  const [text, setText] = useState('')
  const [note, setNote] = useState<AddNote | null>(null)
  const [lastAdded, setLastAdded] = useState<string | null>(null)

  const memory = useMemo(() => getProductMemory(inventory, staples), [inventory, staples])
  const suggestions = useMemo(
    () => getSuggestions(text, memory, staples, shoppingList, new Date()),
    [text, memory, staples, shoppingList]
  )
  const usualItems = useMemo(
    () => getUsualItems(memory, inventory, staples, shoppingList, new Date()),
    [memory, inventory, staples, shoppingList]
  )

  const isTyping = text.trim() !== ''
  // A note hides the suggestions: they would push it out of sight
  const showSuggestions = isTyping && !note && suggestions.length > 0

  // What a screen reader says for the note: its title, then the detail line if it has one
  const noteSpeech = note && (note.kind === 'on_list' ? 'Already on your list' : `You have ${note.name} at home, ${note.detail}`)

  // iOS only: asks VoiceOver to read the note out when it appears, because iOS ignores
  // accessibilityLiveRegion. Android must not run this: TalkBack already reads the note out and
  // would say it twice.
  useEffect(() => {
    if (Platform.OS !== 'ios' || !noteSpeech) return
    // queue: wait for current speech, such as the keyboard or the button that was pressed
    AccessibilityInfo.announceForAccessibilityWithOptions(noteSpeech, { queue: true })
  }, [noteSpeech])

  /**
   * Adds the item, unless it is already on the list or at home. Then it shows a note instead,
   * and `anyway` skips that check. Returns true when added.
   */
  const add = (item: QuickAddItem, anyway = false): boolean => {
    if (!anyway) {
      const now = new Date()
      if (isOnShoppingList(item.name, shoppingList, now)) {
        setNote({ kind: 'on_list', item })
        return false
      }
      const atHome = findAtHome(item.name, inventory, staples, now)
      if (atHome) {
        const detail = atHome.kind === 'staple' ? describeStapleStock(atHome.stock, now) : describeStock(atHome.item)
        setNote({ kind: 'at_home', item, name: atHome.name, detail })
        return false
      }
    }

    addShoppingItem({
      shoppingListId: 'demo-list',
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      quantityUnit: item.unit,
      isChecked: false,
      source: 'manual',
      priority: 'normal',
    })
    hapticAdd()
    const added = describeItem(item)
    AccessibilityInfo.announceForAccessibility(`Added ${added} to your shopping list`)
    setNote(null)
    setText('')
    setLastAdded(added)
    return true
  }

  // The keyboard's enter key and the + button
  const addTyped = () => {
    // The note stays up only while the text is unchanged, so adding again means "add anyway"
    if (note && isTyping) {
      add(note.item, true)
      return
    }
    const item = resolveQuickAdd(text, memory, staples)
    if (item) add(item)
  }

  const pickSuggestion = (suggestion: QuickAddSuggestion) => {
    if (!suggestion.onList) add(suggestion)
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.fieldRow}>
        <View style={styles.field}>
          <Icon name="add" size={20} color={colors.textSecondary} />
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={(value) => {
              setText(value)
              setNote(null)
              setLastAdded(null)
            }}
            onSubmitEditing={addTyped}
            // Keep the keyboard up after adding, so several items go in one after another
            submitBehavior="submit"
            returnKeyType="done"
            placeholder="Add to shopping list"
            placeholderTextColor={colors.textSubtle}
            accessibilityLabel="Item to add to your shopping list"
            autoCapitalize="sentences"
            autoCorrect={false}
            style={styles.input}
          />
        </View>
        <View style={styles.addClip}>
          <Pressable
            onPress={addTyped}
            disabled={!isTyping}
            accessibilityRole="button"
            accessibilityLabel="Add to shopping list"
            accessibilityState={{ disabled: !isTyping }}
            android_ripple={{ color: colors.rippleInverse }}
            style={({ pressed }) => [styles.addButton, !isTyping && styles.addDisabled, pressed && Platform.OS === 'ios' && styles.pressed]}
          >
            <Icon name="add" size={24} color={colors.textInverse} />
          </Pressable>
        </View>
      </View>

      {showSuggestions && (
        <View style={styles.suggestions} accessibilityLabel="Suggestions">
          {suggestions.map((suggestion, index) => (
            <SuggestionRow key={suggestion.key} suggestion={suggestion} divider={index > 0} onPick={pickSuggestion} />
          ))}
        </View>
      )}

      {!isTyping && usualItems.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.chipStrip}
          contentContainerStyle={styles.chipRow}
          accessibilityLabel="Usual items"
        >
          {usualItems.map((item) => (
            <UsualChip
              key={item.key}
              item={item}
              // A chip adds in one tap, with no "at home" note: it already shows "Out" or "Low",
              // and items on the list have no chip
              onPress={() => add(item, true)}
            />
          ))}
        </ScrollView>
      )}

      {note && (
        // The live region is for Android. The effect above covers iOS.
        <View style={styles.note} accessibilityLiveRegion="polite">
          <Icon name="information-circle-outline" size={18} color={colors.warning} />
          <View style={styles.noteText}>
            {note.kind === 'on_list' ? (
              <Text style={styles.noteTitle}>Already on your list</Text>
            ) : (
              <>
                <Text style={styles.noteTitle}>You have {note.name} at home</Text>
                <Text variant="caption" style={styles.noteDetail}>
                  {note.detail}
                </Text>
              </>
            )}
          </View>
          <Pressable
            onPress={() => add(note.item, true)}
            accessibilityRole="button"
            android_ripple={{ color: colors.ripple }}
            hitSlop={6}
            style={styles.noteAction}
          >
            <Text variant="bodyStrong" style={styles.noteActionText}>
              Add anyway
            </Text>
          </Pressable>
        </View>
      )}

      {lastAdded && !note && !isTyping ? (
        <View style={styles.added}>
          <Icon name="checkmark" size={16} color={colors.success} />
          <Text variant="caption" tone="success">
            Added {lastAdded} to your shopping list
          </Text>
        </View>
      ) : null}
    </View>
  )
}

function SuggestionRow({
  suggestion,
  divider,
  onPick,
}: {
  suggestion: QuickAddSuggestion
  divider: boolean
  onPick: (suggestion: QuickAddSuggestion) => void
}) {
  const quantity = formatItemQuantity(suggestion)
  return (
    <Pressable
      onPress={() => onPick(suggestion)}
      disabled={suggestion.onList}
      accessibilityRole="button"
      accessibilityLabel={suggestion.onList ? `${suggestion.name}, on your list` : `Add ${describeItem(suggestion)}`}
      accessibilityState={{ disabled: suggestion.onList }}
      android_ripple={{ color: colors.ripple }}
      style={({ pressed }) => [styles.suggestion, divider && styles.divider, pressed && Platform.OS === 'ios' && styles.pressedRow]}
    >
      <Text style={[styles.suggestionName, suggestion.onList && styles.muted]} numberOfLines={1}>
        {suggestion.name}
      </Text>
      {suggestion.onList ? (
        <Text variant="caption" tone="secondary">
          On your list
        </Text>
      ) : quantity ? (
        <Text variant="body" tone="secondary" style={styles.tabular}>
          {quantity}
        </Text>
      ) : null}
    </Pressable>
  )
}

// Shown on a chip for a product that is out or low
const STATUS_TAGS: Partial<Record<UsualItem['status'], { text: string; spoken: string; color: string }>> = {
  out: { text: 'Out', spoken: 'out at home', color: colors.dangerText },
  low: { text: 'Low', spoken: 'running low', color: colors.warning },
}

function UsualChip({ item, onPress }: { item: UsualItem; onPress: () => void }) {
  const quantity = formatItemQuantity(item)
  const status = STATUS_TAGS[item.status]
  return (
    <View style={styles.chipClip}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Add ${describeItem(item)}${status ? `, ${status.spoken}` : ''}`}
        android_ripple={{ color: colors.ripple }}
        hitSlop={{ top: 6, bottom: 6 }}
        style={({ pressed }) => [styles.chip, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <Icon name="add" size={14} color={colors.textSecondary} />
        <Text variant="body" style={styles.chipName} numberOfLines={1}>
          {item.name}
        </Text>
        {quantity ? (
          <Text variant="body" tone="secondary" style={styles.tabular}>
            {quantity}
          </Text>
        ) : null}
        {status ? (
          <Text variant="caption" style={[styles.chipStatus, { color: status.color }]}>
            {status.text}
          </Text>
        ) : null}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing[2] },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  field: {
    flex: 1,
    height: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingLeft: spacing[3],
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, height: touchTarget, color: colors.text, ...fontSize.base, paddingVertical: 0 },
  addClip: { borderRadius: radii.lg, overflow: 'hidden' },
  addButton: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  addDisabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
  suggestions: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  suggestion: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[3],
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  pressedRow: { backgroundColor: colors.neutral[50] },
  suggestionName: { flex: 1, ...fontSize.base, color: colors.text },
  muted: { color: colors.textSecondary },
  tabular: { fontVariant: ['tabular-nums'] },
  // The strip runs to the screen edges; the screen's side padding is added back inside it
  chipStrip: { marginHorizontal: -spacing[4] },
  chipRow: { gap: spacing[2], paddingHorizontal: spacing[4] },
  chipClip: { borderRadius: radii.full, overflow: 'hidden' },
  chip: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1.5],
    paddingLeft: spacing[2],
    paddingRight: spacing[3],
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    backgroundColor: colors.primarySoft,
  },
  chipName: { maxWidth: 176, color: colors.primary },
  chipStatus: { fontWeight: '500' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingLeft: spacing[3],
    paddingRight: spacing[1],
    paddingVertical: spacing[1],
    borderRadius: radii.lg,
    backgroundColor: colors.warningSoft,
  },
  noteText: { flex: 1, paddingVertical: spacing[1] },
  noteTitle: { color: colors.text },
  noteDetail: { color: colors.warning },
  noteAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing[2] },
  noteActionText: { color: colors.text, textDecorationLine: 'underline' },
  added: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
})
