// The gear icon in a tab's header. Opens /settings.

import { router } from 'expo-router'
import { IconButton } from './IconButton'

export function HeaderSettingsButton() {
  return <IconButton icon="settings-outline" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
}
