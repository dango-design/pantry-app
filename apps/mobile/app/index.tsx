// "/" has no screen of its own. Send people to the Pantry tab, or to sign-in.

import { Redirect } from 'expo-router'
import { useAuth } from '@pantry/data'

export default function Index() {
  const { user, loading } = useAuth()
  if (loading) return null
  return <Redirect href={user ? '/pantry' : '/sign-in'} />
}
