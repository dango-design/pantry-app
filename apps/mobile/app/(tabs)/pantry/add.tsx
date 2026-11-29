// Add a pantry item: /pantry/add
// - ?id=<item id> edits that item instead
// - ?gtin=<14 digits> starts from a barcode (the Check tab's "Add to pantry")
// - ?mode=barcode opens the scanner straight away
// The screen itself is in src/features/pantry/AddItemForm.tsx.

import { useLocalSearchParams } from 'expo-router'
import { AddItemForm } from '@/features/pantry'

export default function AddItemScreen() {
  const { id, gtin, mode } = useLocalSearchParams<{ id?: string; gtin?: string; mode?: string }>()
  return <AddItemForm key={id ?? gtin ?? 'new'} id={id || undefined} gtin={gtin || undefined} mode={mode} />
}
