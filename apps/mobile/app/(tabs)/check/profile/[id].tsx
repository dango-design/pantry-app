// /check/profile/[id]: add a person (id "new") or edit one.
// The screen's code (and the verdict engine it uses) loads the first time this route opens.

import { lazy } from 'react'
import { LazyScreen } from '@/features/allergy'

const ProfileScreen = lazy(() => import('@/features/allergy/screens/ProfileScreen'))

export default function ProfileRoute() {
  return <LazyScreen screen={ProfileScreen} />
}
