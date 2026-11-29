// A labelled row of chips for picking one value (unit, category, storage, difficulty).
// `scroll` puts the chips on one line that scrolls sideways; otherwise they wrap.
// Takes the same options as SelectField, which suits longer lists.

import { ScrollView, StyleSheet, View } from 'react-native'
import { Chip } from './Chip'
import { Text } from './Text'
import type { SelectOption } from './SelectField'
import { spacing } from './theme'

export interface ChoiceChipsProps<T extends string> {
  label: string
  options: SelectOption<T>[]
  value: T | undefined
  onChange: (value: T) => void
  scroll?: boolean
}

export function ChoiceChips<T extends string>({ label, options, value, onChange, scroll = false }: ChoiceChipsProps<T>) {
  const chips = options.map((option) => (
    <Chip
      key={option.value}
      label={option.label}
      dotColor={option.dotColor}
      selected={option.value === value}
      onPress={() => onChange(option.value)}
    />
  ))

  return (
    <View style={styles.wrapper} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text variant="bodyStrong">{label}</Text>
      {scroll ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.row}
        >
          {chips}
        </ScrollView>
      ) : (
        <View style={[styles.row, styles.wrap]}>{chips}</View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing[2] },
  // Vertical padding leaves room for the chips' larger touch area
  row: { gap: spacing[2], paddingVertical: spacing[1] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
})
