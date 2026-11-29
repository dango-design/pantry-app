// The Check tab's Stack. Owned by the Allergy agent: add Stack.Screen entries for new screens here.

import { Stack } from 'expo-router'
import { stackScreenOptions, tabRootOptions } from '@/ui'

// Deep links to a detail screen still get the tab's first screen underneath, so back works
export const unstable_settings = { anchor: 'index' }

export default function CheckLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={tabRootOptions('Check')} />
      <Stack.Screen name="profiles" options={{ title: 'Allergy profiles' }} />
      <Stack.Screen name="profile/[id]" options={{ title: 'Profile' }} />
      <Stack.Screen name="product/[gtin]" options={{ title: 'Product' }} />
      <Stack.Screen name="chef-card" options={{ title: 'Chef card' }} />
    </Stack>
  )
}
