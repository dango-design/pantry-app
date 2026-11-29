// A small heading above a group of cards or rows, with an optional text action on the right ("See all").

import { Pressable, StyleSheet, View } from 'react-native'
import { Text } from './Text'
import { colors, spacing } from './theme'

export interface SectionHeaderProps {
  title: string
  action?: { label: string; onPress: () => void }
}

export function SectionHeader({ title, action }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text variant="label" tone="secondary" style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {action && (
        <Pressable
          onPress={action.onPress}
          accessibilityRole="button"
          android_ripple={{ color: colors.ripple, borderless: true }}
          hitSlop={12}
          style={styles.action}
        >
          <Text variant="bodyStrong">{action.label}</Text>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing[2],
    paddingBottom: spacing[1],
    minHeight: 32,
  },
  title: { flex: 1 },
  action: { paddingHorizontal: spacing[1], paddingVertical: spacing[1] },
})
