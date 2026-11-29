// Shared header settings for every Stack, and the options for a tab's first screen.

import type { NativeStackNavigationOptions } from 'expo-router'
import { HeaderSettingsButton } from './HeaderSettingsButton'
import { colors } from './theme'

/** Header look for every Stack: white bar, charcoal title, back arrow without text. */
export const stackScreenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '600', color: colors.text },
  headerShadowVisible: true,
  headerBackButtonDisplayMode: 'minimal',
  contentStyle: { backgroundColor: colors.background },
}

/** Options for the first screen of a tab: its title and the settings gear on the right. */
export function tabRootOptions(title: string): NativeStackNavigationOptions {
  return { title, headerRight: () => <HeaderSettingsButton /> }
}
