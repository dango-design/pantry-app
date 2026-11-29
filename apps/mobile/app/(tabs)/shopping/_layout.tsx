// The Shopping tab's Stack. Owned by the Shopping agent: add Stack.Screen entries for new screens here.

import { Stack } from 'expo-router'
import { stackScreenOptions, tabRootOptions } from '@/ui'

// Deep links to a detail screen still get the tab's first screen underneath, so back works
export const unstable_settings = { anchor: 'index' }

export default function ShoppingLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={tabRootOptions('Shopping')} />
      <Stack.Screen name="edit" options={{ title: 'Edit item' }} />
      <Stack.Screen name="put-away" options={{ title: 'Add to pantry' }} />
    </Stack>
  )
}
