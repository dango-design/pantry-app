// A date field for yyyy-MM-dd dates. Tapping it opens a sheet with optional quick choices
// (+3 days, +1 week, ...), a box to type a date, and a month calendar. There is no
// native date picker module in Expo Go's set we use, so this is built from plain views.

import { useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import {
  addDays,
  addMonths,
  format,
  getDaysInMonth,
  getDay,
  isValid,
  parseISO,
  startOfMonth,
} from 'date-fns'
import { toLocalDateString, todayDateString } from '@pantry/core/dates'
import { describeDay } from './describeDay'
import { BottomSheet } from './BottomSheet'
import { Button } from './Button'
import { Chip } from './Chip'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { Text } from './Text'
import { TextField } from './TextField'
import { colors, fontSize, radii, spacing, touchTarget } from './theme'

/** A quick choice in the date sheet, such as "+1 week" or "Yesterday" */
export interface QuickDate {
  label: string
  /** Days from today */
  days?: number
  /** Months from today */
  months?: number
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function quickDate(choice: QuickDate): string {
  const today = new Date()
  const date = choice.months !== undefined ? addMonths(today, choice.months) : addDays(today, choice.days ?? 0)
  return toLocalDateString(date)
}

/** A typed date as yyyy-MM-dd, or null when it is not a real date */
function parseTyped(text: string): string | null {
  const trimmed = text.trim()
  if (!DATE_PATTERN.test(trimmed)) return null
  const date = parseISO(trimmed)
  return isValid(date) ? toLocalDateString(date) : null
}

export interface DateFieldProps {
  label: string
  /** yyyy-MM-dd */
  value: string
  onChange: (date: string) => void
  hint?: string
  /** Chips at the top of the sheet. Default none. */
  quickChoices?: QuickDate[]
}

const NO_CHOICES: QuickDate[] = []

export function DateField({ label, value, onChange, hint, quickChoices = NO_CHOICES }: DateFieldProps) {
  const [open, setOpen] = useState(false)
  const shown = value && isValid(parseISO(value)) ? `${format(parseISO(value), 'EEE, MMM d, yyyy')} · ${describeDay(value)}` : 'Pick a date'

  return (
    <View style={styles.wrapper}>
      <Text variant="bodyStrong">{label}</Text>
      <View style={styles.boxClip}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${shown}`}
          accessibilityHint="Opens a calendar"
          android_ripple={{ color: colors.ripple }}
          style={({ pressed }) => [styles.box, pressed && Platform.OS === 'ios' && styles.pressed]}
        >
          <Icon name="calendar-outline" size={18} color={colors.textSecondary} />
          <Text style={styles.value} numberOfLines={1}>
            {shown}
          </Text>
        </Pressable>
      </View>
      {hint ? (
        <Text variant="caption" tone="secondary">
          {hint}
        </Text>
      ) : null}
      {open ? (
        <DateSheet
          title={label}
          value={value}
          quickChoices={quickChoices}
          onClose={() => setOpen(false)}
          onPick={(date) => {
            onChange(date)
            setOpen(false)
          }}
        />
      ) : null}
    </View>
  )
}

interface DateSheetProps {
  title: string
  value: string
  quickChoices: QuickDate[]
  onPick: (date: string) => void
  onClose: () => void
}

// Mounted only while open, so the month and the typed text start fresh each time
function DateSheet({ title, value, quickChoices, onPick, onClose }: DateSheetProps) {
  const start = value && isValid(parseISO(value)) ? parseISO(value) : new Date()
  const [month, setMonth] = useState(() => startOfMonth(start))
  const [typed, setTyped] = useState(value)
  const typedDate = parseTyped(typed)
  const today = todayDateString()

  const blanks = getDay(month)
  const days = getDaysInMonth(month)
  const cells: (string | null)[] = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: days }, (_, i) => toLocalDateString(addDays(month, i))),
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))

  return (
    <BottomSheet visible onClose={onClose} title={title}>
      {quickChoices.length > 0 ? (
        <View style={styles.chips}>
          {quickChoices.map((choice) => (
            <Chip key={choice.label} label={choice.label} onPress={() => onPick(quickDate(choice))} />
          ))}
        </View>
      ) : null}

      <View style={styles.typedRow}>
        <View style={styles.typedField}>
          <TextField
            label="Or type a date"
            value={typed}
            onChangeText={setTyped}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            autoCorrect={false}
            maxLength={10}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (typedDate) onPick(typedDate)
            }}
            error={typed.trim() !== '' && !typedDate && typed.trim().length >= 10 ? 'Use the form 2026-12-31' : null}
          />
        </View>
        <Button title="Use" variant="secondary" disabled={!typedDate} onPress={() => typedDate && onPick(typedDate)} style={styles.useButton} />
      </View>

      <View style={styles.monthRow}>
        <IconButton icon="chevron-back" accessibilityLabel="Previous month" onPress={() => setMonth((m) => addMonths(m, -1))} />
        <Text variant="subheading" style={styles.monthTitle} accessibilityRole="header">
          {format(month, 'MMMM yyyy')}
        </Text>
        <IconButton icon="chevron-forward" accessibilityLabel="Next month" onPress={() => setMonth((m) => addMonths(m, 1))} />
      </View>

      <View style={styles.week}>
        {WEEKDAYS.map((day, index) => (
          <Text key={index} variant="caption" tone="secondary" style={styles.weekday}>
            {day}
          </Text>
        ))}
      </View>
      {weeks.map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((date, col) => {
            if (!date) return <View key={col} style={styles.cell} />
            const selected = date === value
            const isToday = date === today
            return (
              <View key={col} style={styles.cell}>
                <Pressable
                  onPress={() => onPick(date)}
                  accessibilityRole="button"
                  accessibilityLabel={format(parseISO(date), 'EEEE, MMMM d')}
                  accessibilityState={{ selected }}
                  android_ripple={{ color: colors.ripple, borderless: true }}
                  style={[styles.day, selected && styles.daySelected, !selected && isToday && styles.dayToday]}
                >
                  <Text style={[styles.dayText, selected && styles.dayTextSelected]}>{parseISO(date).getDate()}</Text>
                </Pressable>
              </View>
            )
          })}
        </View>
      ))}
    </BottomSheet>
  )
}

const DAY = 40

const styles = StyleSheet.create({
  wrapper: { gap: spacing[1.5] },
  boxClip: { borderRadius: radii.lg, overflow: 'hidden' },
  box: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    borderWidth: 1,
    borderColor: colors.neutral[300],
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing[3],
  },
  pressed: { backgroundColor: colors.neutral[50] },
  value: { flex: 1, ...fontSize.base, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  typedRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing[2] },
  typedField: { flex: 1 },
  useButton: { marginBottom: 0 },
  monthRow: { flexDirection: 'row', alignItems: 'center' },
  monthTitle: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: DAY, height: DAY, borderRadius: DAY / 2, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: colors.primary },
  dayToday: { borderWidth: 1, borderColor: colors.primary },
  dayText: { ...fontSize.sm, color: colors.text, fontVariant: ['tabular-nums'] },
  dayTextSelected: { color: colors.textInverse, fontWeight: '600' },
})
