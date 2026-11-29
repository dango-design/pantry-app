// /check/profiles: the people the household checks food for. Settings links here.
// The screen's code (and the verdict engine it uses) loads the first time this route opens.

import { lazy } from 'react'
import { LazyScreen } from '@/features/allergy'

const ProfilesScreen = lazy(() => import('@/features/allergy/screens/ProfilesScreen'))

export default function ProfilesRoute() {
  return <LazyScreen screen={ProfilesScreen} />
}
