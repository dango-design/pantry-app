// "Keep in stock" settings for one product: /pantry/staple?name=<product name>

import { useLocalSearchParams } from 'expo-router'
import { EmptyState, Screen } from '@/ui'
import { StapleForm } from '@/features/pantry'

export default function StapleScreen() {
  const { name } = useLocalSearchParams<{ name?: string }>()
  // StapleForm brings its own Screen (with the Save button pinned above the keyboard)
  if (name) return <StapleForm key={name} name={name} />
  return (
    <Screen refreshable={false}>
      <EmptyState title="No product picked" message="Open an item and tap “Keep in stock”." />
    </Screen>
  )
}
