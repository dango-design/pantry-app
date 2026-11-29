// A labelled text input with an error or hint line under it. Takes every React Native TextInput prop.

import { useState, type ComponentRef, type Ref } from 'react'
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { Text } from './Text'
import { colors, fontSize, radii, spacing, touchTarget } from './theme'

export interface TextFieldProps extends TextInputProps {
  label?: string
  /** Shown in red under the field, and turns the border red */
  error?: string | null
  /** Shown in gray under the field when there is no error */
  hint?: string
  /** For focusing the field from code, e.g. moving to the next field */
  ref?: Ref<ComponentRef<typeof TextInput>>
}

export function TextField({ label, error, hint, style, onFocus, onBlur, editable = true, ref, ...props }: TextFieldProps) {
  const [focused, setFocused] = useState(false)
  return (
    <View style={styles.wrapper}>
      {label ? <Text variant="bodyStrong">{label}</Text> : null}
      <TextInput
        ref={ref}
        {...props}
        editable={editable}
        accessibilityLabel={props.accessibilityLabel ?? label}
        placeholderTextColor={colors.textSubtle}
        onFocus={(event) => {
          setFocused(true)
          onFocus?.(event)
        }}
        onBlur={(event) => {
          setFocused(false)
          onBlur?.(event)
        }}
        style={[
          styles.input,
          props.multiline && styles.multiline,
          focused && styles.focused,
          error ? styles.errorBorder : null,
          !editable && styles.readOnly,
          style,
        ]}
      />
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="secondary">
          {hint}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing[1.5] },
  input: {
    minHeight: touchTarget,
    borderWidth: 1,
    borderColor: colors.neutral[300],
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    color: colors.text,
    ...fontSize.base,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  focused: { borderColor: colors.primary },
  errorBorder: { borderColor: colors.danger },
  readOnly: { backgroundColor: colors.neutral[50], color: colors.textSecondary },
})
