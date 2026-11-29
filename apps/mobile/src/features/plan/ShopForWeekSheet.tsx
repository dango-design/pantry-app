// Review what the week's planned meals need before it goes on the shopping list.
// Like the web app's ShopForWeekSheet: required items to buy start ticked; optional ones and ones
// the pantry may already cover (in another unit) are left for you to tick.

import { useState, type ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { formatQuantity, type ShopLine } from '@pantry/core/mealPlan'
import { BottomSheet, Button, Icon, Notice, Text, colors, radii, spacing, useLastValue } from '@/ui'
import { plural } from './recipeFormat'

export interface ShopForWeekSheetProps {
  visible: boolean
  title: string
  mealCount: number
  lines: ShopLine[]
  onClose: () => void
  onConfirm: (lines: ShopLine[]) => void
}

export function ShopForWeekSheet({ visible, title, mealCount, lines, onClose, onConfirm }: ShopForWeekSheetProps) {
  const [selected, setSelected] = useState<Set<string>>(() => defaultSelection(lines))
  const [showCovered, setShowCovered] = useState(false)
  // Each time the sheet opens, the ticks start fresh from the current lines
  const [wasVisible, setWasVisible] = useState(visible)
  if (visible !== wasVisible) {
    setWasVisible(visible)
    if (visible) {
      setSelected(defaultSelection(lines))
      setShowCovered(false)
    }
  }
  // Keep showing the last lines while the sheet slides away
  const shown = useLastValue(visible ? lines : null) ?? lines

  const toBuy = shown.filter((l) => l.status === 'buy')
  const toCheck = shown.filter((l) => l.status === 'check')
  const onList = shown.filter((l) => l.status === 'on_list')
  const covered = shown.filter((l) => l.status === 'covered')
  const selectedLines = shown.filter((l) => selected.has(l.key))

  const toggle = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <Button
          title={selectedLines.length > 0 ? `Add ${plural(selectedLines.length, 'item')} to list` : 'Nothing selected'}
          icon="cart-outline"
          onPress={() => onConfirm(selectedLines)}
          disabled={selectedLines.length === 0}
          fullWidth
        />
      }
    >
      <Text variant="body" tone="secondary">
        {plural(mealCount, 'planned meal')}, scaled to servings
      </Text>

      {toBuy.length === 0 && toCheck.length === 0 && (
        <Notice tone="success" message="You have everything for these meals." />
      )}

      {toBuy.length > 0 && (
        <Section title="To buy" count={toBuy.length}>
          {toBuy.map((line) => (
            <SelectableLine key={line.key} line={line} selected={selected.has(line.key)} onToggle={() => toggle(line.key)} />
          ))}
        </Section>
      )}

      {toCheck.length > 0 && (
        <Section
          title="Check your pantry"
          count={toCheck.length}
          hint="You have these in a different unit, so we can’t tell if it’s enough."
        >
          {toCheck.map((line) => (
            <SelectableLine key={line.key} line={line} selected={selected.has(line.key)} onToggle={() => toggle(line.key)} />
          ))}
        </Section>
      )}

      {onList.length > 0 && (
        <Section title="Already on your list" count={onList.length}>
          {onList.map((line) => (
            <InfoLine key={line.key} line={line} detail={`For ${line.recipes.join(', ')}`} />
          ))}
        </Section>
      )}

      {covered.length > 0 && (
        <View>
          <Pressable
            onPress={() => setShowCovered(!showCovered)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showCovered }}
            android_ripple={{ color: colors.ripple }}
            style={styles.coveredHeader}
          >
            <Text variant="bodyStrong" style={styles.flex}>
              In your pantry <Text tone="subtle">({covered.length})</Text>
            </Text>
            <Icon name={showCovered ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
          </Pressable>
          {showCovered &&
            covered.map((line) => (
              <InfoLine
                key={line.key}
                line={line}
                detail={`You have ${formatQuantity(line.inPantry, line.unit)} · for ${line.recipes.join(', ')}`}
              />
            ))}
        </View>
      )}
    </BottomSheet>
  )
}

function defaultSelection(lines: ShopLine[]): Set<string> {
  return new Set(lines.filter((l) => l.status === 'buy' && !l.optional).map((l) => l.key))
}

function Section({ title, count, hint, children }: { title: string; count: number; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionTitle}>
        <Text variant="bodyStrong">
          {title} <Text tone="subtle">({count})</Text>
        </Text>
        {hint ? (
          <Text variant="caption" tone="secondary">
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  )
}

function SelectableLine({ line, selected, onToggle }: { line: ShopLine; selected: boolean; onToggle: () => void }) {
  const pantryNote =
    line.status === 'check'
      ? `You have ${line.pantryMatches.map((m) => `${m.name} (${formatQuantity(m.quantity, m.quantityUnit)})`).join(', ')}`
      : line.inPantry > 0
        ? `You have ${formatQuantity(line.inPantry, line.unit)}`
        : null

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${line.name}, ${formatQuantity(line.toBuy, line.unit)}`}
      android_ripple={{ color: colors.ripple }}
      style={({ pressed }) => [styles.line, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <View style={[styles.box, selected && styles.boxOn]}>
        {selected && <Icon name="checkmark" size={14} color={colors.textInverse} />}
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">
          {line.name}
          {line.optional ? <Text variant="caption" tone="subtle">{'  '}optional</Text> : null}
        </Text>
        <Text variant="caption" tone="secondary">
          For {line.recipes.join(', ')}
        </Text>
        {pantryNote ? (
          <Text variant="caption" tone="secondary" style={line.status === 'check' ? { color: colors.warning } : undefined}>
            {pantryNote}
          </Text>
        ) : null}
      </View>
      <Text variant="body" style={styles.amount}>
        {formatQuantity(line.toBuy, line.unit)}
      </Text>
    </Pressable>
  )
}

function InfoLine({ line, detail }: { line: ShopLine; detail: string }) {
  return (
    <View style={styles.infoLine}>
      <View style={styles.flex}>
        <Text variant="body" tone="secondary">
          {line.name}
        </Text>
        <Text variant="caption" tone="subtle">
          {detail}
        </Text>
      </View>
      <Text variant="body" tone="subtle" style={styles.amount}>
        {formatQuantity(line.needed, line.unit)}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing[1] },
  sectionTitle: { gap: 2, paddingTop: spacing[2] },
  line: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[3],
    paddingVertical: spacing[2],
  },
  pressed: { backgroundColor: colors.neutral[50] },
  box: {
    width: 22,
    height: 22,
    marginTop: 1,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.neutral[300],
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  amount: { fontVariant: ['tabular-nums'] },
  infoLine: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3], paddingVertical: spacing[1.5] },
  coveredHeader: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
})
