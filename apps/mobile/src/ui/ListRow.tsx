// One tappable line in a list or settings card: optional icon, title, subtitle, and a value or control on the right.

import type { ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { colors, radii, spacing, touchTarget } from './theme'

export interface ListRowProps {
  title: string
  subtitle?: string
  /** An Ionicons name shown in a soft square on the left */
  icon?: IconName
  /** Anything on the left instead of an icon (a color dot, a thumbnail) */
  left?: ReactNode
  /** Short text on the right, such as a count or the current setting */
  value?: string
  /** A control on the right (a Switch, a Stepper, a Badge). Shown after `value`. */
  right?: ReactNode
  onPress?: () => void
  /** Show a chevron. Default: true when onPress is set and there is no `right`. */
  chevron?: boolean
  /** Red title and icon, for sign out or delete */
  danger?: boolean
  disabled?: boolean
  /** Draw a line above the row, for rows after the first in a card */
  divider?: boolean
  accessibilityLabel?: string
}

export function ListRow({
  title,
  subtitle,
  icon,
  left,
  value,
  right,
  onPress,
  chevron,
  danger = false,
  disabled = false,
  divider = false,
  accessibilityLabel,
}: ListRowProps) {
  const showChevron = chevron ?? (onPress !== undefined && right === undefined)
  const tint = danger ? colors.danger : colors.neutral[600]

  const content = (
    <>
      {left ??
        (icon && (
          <View style={[styles.iconBox, danger && styles.iconBoxDanger]}>
            <Icon name={icon} size={20} color={tint} />
          </View>
        ))}
      <View style={styles.text}>
        <Text variant="bodyStrong" tone={danger ? 'danger' : 'default'} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="secondary" numberOfLines={3}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="body" tone="secondary" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {right}
      {showChevron && <Icon name="chevron-forward" size={18} color={danger ? colors.danger : colors.textSubtle} />}
    </>
  )

  return (
    <View style={divider && styles.divider}>
      {onPress ? (
        <Pressable
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
          accessibilityState={{ disabled }}
          android_ripple={{ color: colors.ripple }}
          style={({ pressed }) => [styles.row, disabled && styles.disabled, pressed && Platform.OS === 'ios' && styles.pressed]}
        >
          {content}
        </Pressable>
      ) : (
        <View style={[styles.row, disabled && styles.disabled]} accessible accessibilityLabel={accessibilityLabel}>
          {content}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + spacing[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.neutral[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxDanger: { backgroundColor: colors.dangerSoft },
  text: { flex: 1, gap: 2 },
  value: { maxWidth: '40%' },
  disabled: { opacity: 0.5 },
  pressed: { backgroundColor: colors.neutral[50] },
})
