// /check/chef-card: a card with the selected people's allergies to show restaurant staff.
// The screen's code (and the verdict engine it uses) loads the first time this route opens.

import { lazy } from 'react'
import { LazyScreen } from '@/features/allergy'

const ChefCardScreen = lazy(() => import('@/features/allergy/screens/ChefCardScreen'))

export default function ChefCardRoute() {
  return <LazyScreen screen={ChefCardScreen} />
}
