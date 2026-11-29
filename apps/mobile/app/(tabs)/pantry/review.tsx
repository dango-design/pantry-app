// Check and add what a photo or receipt shows: /pantry/review?kind=photo|receipt
// The screen is in src/features/pantry/ReviewItems.tsx.

import { useLocalSearchParams } from 'expo-router'
import { ReviewItems } from '@/features/pantry'

export default function ReviewScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>()
  return <ReviewItems kind={kind === 'receipt' ? 'receipt' : 'photo'} />
}
