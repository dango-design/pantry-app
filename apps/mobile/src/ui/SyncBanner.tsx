// A thin strip that appears only when a signed-in household is offline or sync hit a problem. Tapping it opens Settings.

import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'
import { useDataMode, useSyncStatus } from '@pantry/data'
import { Icon } from './Icon'
import { Text } from './Text'
import { colors, spacing } from './theme'

/** "1 change" / "3 changes" */
function changes(count: number): string {
  return count === 1 ? '1 change' : `${count} changes`
}

export function SyncBanner() {
  const mode = useDataMode()
  const { status, pending, lastError } = useSyncStatus()
  if (mode !== 'cloud' || (status !== 'offline' && status !== 'error')) return null

  const offline = status === 'offline'
  const message = offline
    ? pending > 0
      ? `Offline. ${changes(pending)} will sync when you're back online.`
      : 'Offline. Showing what was saved on this phone.'
    : lastError ?? 'Some changes could not be saved. Tap for details.'

  return (
    <Pressable
      onPress={() => router.push('/settings')}
      accessibilityRole="button"
      accessibilityHint="Opens sync details in Settings"
      android_ripple={{ color: colors.ripple }}
      style={[styles.banner, offline ? styles.offline : styles.error]}
    >
      <Icon
        name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'}
        size={16}
        color={offline ? colors.neutral[700] : colors.dangerText}
      />
      <Text variant="caption" style={[styles.text, { color: offline ? colors.neutral[700] : colors.dangerText }]} numberOfLines={2}>
        {message}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    minHeight: 36,
  },
  offline: { backgroundColor: colors.neutral[100] },
  error: { backgroundColor: colors.dangerSoft },
  text: { flex: 1 },
})
