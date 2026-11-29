// A centered icon, title, message and optional button, for lists with nothing in them yet.

import { StyleSheet, View } from 'react-native'
import { Button } from './Button'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { colors, spacing } from './theme'

export interface EmptyStateProps {
  title: string
  message?: string
  icon?: IconName
  action?: { label: string; onPress: () => void }
}

export function EmptyState({ title, message, icon = 'file-tray-outline', action }: EmptyStateProps) {
  return (
    <View style={styles.box}>
      <View style={styles.iconCircle}>
        <Icon name={icon} size={28} color={colors.textSecondary} />
      </View>
      <Text variant="subheading" align="center">
        {title}
      </Text>
      {message ? (
        <Text variant="body" tone="secondary" align="center">
          {message}
        </Text>
      ) : null}
      {action ? <Button title={action.label} onPress={action.onPress} style={styles.button} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: spacing[2], paddingVertical: spacing[10], paddingHorizontal: spacing[6] },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.neutral[100],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[2],
  },
  button: { marginTop: spacing[2], alignSelf: 'center' },
})
