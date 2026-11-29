// /check: pick who to check for, scan or type a barcode, see saved and recent products.
// The screen's code (and the verdict engine it uses) loads the first time this route opens.

import { lazy } from 'react'
import { LazyScreen } from '@/features/allergy'

const CheckScreen = lazy(() => import('@/features/allergy/screens/CheckScreen'))

export default function CheckRoute() {
  return <LazyScreen screen={CheckScreen} />
}
