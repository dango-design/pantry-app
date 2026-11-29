// The Pantry tab's Stack. Owned by the Pantry agent.

import { Stack } from 'expo-router'
import { stackScreenOptions, tabRootOptions } from '@/ui'

// Deep links to a detail screen still get the tab's first screen underneath, so back works
export const unstable_settings = { anchor: 'index' }

export default function PantryLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={tabRootOptions('Pantry')} />
      <Stack.Screen name="item/[id]" options={{ title: 'Item details' }} />
      <Stack.Screen name="add" options={{ title: 'Add item' }} />
      <Stack.Screen name="staple" options={{ title: 'Keep in stock' }} />
      <Stack.Screen name="scan" options={{ title: 'Scan barcode', headerStyle: { backgroundColor: '#000' }, headerTintColor: '#fff', headerTitleStyle: { color: '#fff' } }} />
      <Stack.Screen name="review" options={{ title: 'Review items' }} />
    </Stack>
  )
}
