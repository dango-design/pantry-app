// Text in the app's type scale. Use this instead of React Native's Text so sizes and colors stay consistent.

import { Text as RNText, StyleSheet, type TextProps as RNTextProps } from 'react-native'
import { colors, fontSize, fontWeight } from './theme'

export type TextVariant = 'title' | 'heading' | 'subheading' | 'body' | 'bodyStrong' | 'caption' | 'label'
export type TextTone = 'default' | 'secondary' | 'subtle' | 'inverse' | 'danger' | 'success'

export interface TextProps extends RNTextProps {
  /** title 24, heading 20, subheading 16 semibold, body 14, bodyStrong 14 medium, caption 12, label 12 medium caps */
  variant?: TextVariant
  tone?: TextTone
  align?: 'left' | 'center' | 'right'
}

export function Text({ variant = 'body', tone = 'default', align, style, ...props }: TextProps) {
  return (
    <RNText
      {...props}
      style={[styles[variant], { color: toneColor[tone] }, align ? { textAlign: align } : null, style]}
    />
  )
}

const toneColor: Record<TextTone, string> = {
  default: colors.text,
  secondary: colors.textSecondary,
  subtle: colors.textSubtle,
  inverse: colors.textInverse,
  danger: colors.dangerText,
  success: colors.success,
}

const styles = StyleSheet.create({
  title: { ...fontSize['2xl'], fontWeight: fontWeight.bold },
  heading: { ...fontSize.xl, fontWeight: fontWeight.semibold },
  subheading: { ...fontSize.base, fontWeight: fontWeight.semibold },
  body: { ...fontSize.sm, fontWeight: fontWeight.normal },
  bodyStrong: { ...fontSize.sm, fontWeight: fontWeight.medium },
  caption: { ...fontSize.xs, fontWeight: fontWeight.normal },
  label: { ...fontSize.xs, fontWeight: fontWeight.medium, textTransform: 'uppercase', letterSpacing: 0.5 },
})
