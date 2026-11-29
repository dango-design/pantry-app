// A rounded search box with a magnifier icon and a clear button.

import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { colors, fontSize, radii, spacing, touchTarget } from './theme'

export interface SearchFieldProps extends Omit<TextInputProps, 'value' | 'onChangeText' | 'style'> {
  value: string
  onChangeText: (text: string) => void
  /** Called after the clear button empties the field */
  onClear?: () => void
  /** Style for the outer box */
  style?: StyleProp<ViewStyle>
}

export function SearchField({ value, onChangeText, onClear, placeholder = 'Search', style, ...props }: SearchFieldProps) {
  return (
    <View style={[styles.box, style]}>
      <Icon name="search" size={18} color={colors.textSecondary} />
      <TextInput
        {...props}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel={props.accessibilityLabel ?? placeholder}
        style={styles.input}
      />
      {value.length > 0 && (
        <IconButton
          icon="close-circle"
          size={18}
          color={colors.textSubtle}
          accessibilityLabel="Clear search"
          onPress={() => {
            onChangeText('')
            onClear?.()
          }}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    height: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingLeft: spacing[3],
    borderRadius: radii.full,
    backgroundColor: colors.neutral[100],
  },
  input: { flex: 1, height: touchTarget, color: colors.text, ...fontSize.base, paddingVertical: 0 },
})
