// A form field that opens a sheet of choices, in place of a web <select>.
// OptionSheet is the sheet on its own, for picking one value outside a form (a unit, a role).
// For a few short choices that fit on screen, ChoiceChips is quicker to use.

import { useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'
import { ListRow } from './ListRow'
import { Text } from './Text'
import { colors, fontSize, radii, spacing, touchTarget } from './theme'

export interface SelectOption<T extends string> {
  value: T
  label: string
  description?: string
  /** A small color dot before the label */
  dotColor?: string
  /** Short text on the right of the row in the sheet, such as a unit's abbreviation */
  detail?: string
}

export interface OptionSheetProps<T extends string> {
  visible: boolean
  title: string
  options: SelectOption<T>[]
  value?: T
  onSelect: (value: T) => void
  onClose: () => void
}

export function OptionSheet<T extends string>({ visible, title, options, value, onSelect, onClose }: OptionSheetProps<T>) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.list}>
        {options.map((option, index) => (
          <ListRow
            key={option.value}
            title={option.label}
            subtitle={option.description}
            value={option.detail}
            chevron={false}
            divider={index > 0}
            left={option.dotColor ? <View style={[styles.dot, { backgroundColor: option.dotColor }]} /> : undefined}
            right={
              <View style={styles.check}>
                {option.value === value ? <Icon name="checkmark" size={22} color={colors.primary} /> : null}
              </View>
            }
            accessibilityLabel={option.value === value ? `${option.label}, selected` : option.label}
            onPress={() => {
              onSelect(option.value)
              onClose()
            }}
          />
        ))}
      </View>
    </BottomSheet>
  )
}

export interface SelectFieldProps<T extends string> {
  label: string
  value: T
  options: SelectOption<T>[]
  onChange: (value: T) => void
  hint?: string
  /** Title of the sheet. Default: the label. */
  sheetTitle?: string
}

export function SelectField<T extends string>({ label, value, options, onChange, hint, sheetTitle }: SelectFieldProps<T>) {
  const [open, setOpen] = useState(false)
  const current = options.find((option) => option.value === value)

  return (
    <View style={styles.wrapper}>
      <Text variant="bodyStrong">{label}</Text>
      <View style={styles.boxClip}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${current?.label ?? value}`}
          accessibilityHint="Opens a list of choices"
          android_ripple={{ color: colors.ripple }}
          style={({ pressed }) => [styles.box, pressed && Platform.OS === 'ios' && styles.pressed]}
        >
          {current?.dotColor ? <View style={[styles.dot, { backgroundColor: current.dotColor }]} /> : null}
          <Text style={styles.value} numberOfLines={1}>
            {current?.label ?? value}
          </Text>
          <Icon name="chevron-down" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>
      {hint ? (
        <Text variant="caption" tone="secondary">
          {hint}
        </Text>
      ) : null}
      <OptionSheet
        visible={open}
        title={sheetTitle ?? label}
        options={options}
        value={value}
        onSelect={onChange}
        onClose={() => setOpen(false)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  list: { marginHorizontal: -spacing[4] },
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
  dot: { width: 10, height: 10, borderRadius: 5 },
  check: { width: 24, alignItems: 'center' },
})
