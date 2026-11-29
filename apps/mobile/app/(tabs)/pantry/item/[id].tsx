// One pantry item: /pantry/item/<id>. The screen itself is in src/features/pantry/ItemDetail.tsx.

import { useLocalSearchParams } from 'expo-router'
import { ItemDetail } from '@/features/pantry'

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <ItemDetail key={id} id={id ?? ''} />
}
