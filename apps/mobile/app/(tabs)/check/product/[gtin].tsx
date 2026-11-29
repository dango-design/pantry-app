// /check/product/[gtin]: the verdict for one product for each selected person.
// The screen's code (and the verdict engine it uses) loads the first time this route opens.

import { lazy } from 'react'
import { LazyScreen } from '@/features/allergy'

const ProductScreen = lazy(() => import('@/features/allergy/screens/ProductScreen'))

export default function ProductRoute() {
  return <LazyScreen screen={ProductScreen} />
}
