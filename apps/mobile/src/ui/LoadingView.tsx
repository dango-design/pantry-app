// A centered spinner with an optional line of text, for a screen that is still loading.

import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { Text } from './Text'
import { colors, spacing } from './theme'

export interface LoadingViewProps {
  message?: string
}

export function LoadingView({ message }: LoadingViewProps) {
  return (
    <View style={styles.box} accessibilityRole="progressbar" accessibilityLabel={message ?? 'Loading'}>
      <ActivityIndicator size="large" color={colors.primary} />
      {message ? (
        <Text variant="body" tone="secondary" align="center">
          {message}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing[3], padding: spacing[6] },
})
