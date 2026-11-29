// Sign-in state for both apps. No DOM and no router, so it runs in the
// browser and in React Native. The web app wraps it for its routes.
//
// It also decides which data the stores hold: after sign-in it switches them
// to the household's cloud data and starts sync; after sign-out it switches
// back to this device's demo data.
//
// Written with createElement instead of JSX so the package needs no JSX setup.

import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session, User as SupabaseUser } from '@supabase/supabase-js'
import { EXISTING_ACCOUNT_MESSAGE, isExistingAccount } from '@pantry/core/signUp'
import { getConfig, getSupabaseOrNull } from '../config'
import { cachedHouseholdId, enterCloudMode, enterDemoMode, whenPantryDataReady } from '../session'
import { DEMO_USER, usePantryStore } from '../store/pantryStore'
import { useDataModeStore } from '../store/mode'
import { refreshHousehold } from './householdRefresh'

const SETUP_ERROR_MESSAGE = 'We couldn’t finish setting up your pantry. Check your connection and try again.'
const NOT_CONFIGURED_MESSAGE = 'Sign-in needs Supabase. Pass supabaseUrl and supabaseKey to configurePantryData.'

export interface DemoUser {
  id: string
  email: string
  user_metadata: {
    display_name: string
  }
}

export type AuthUser = SupabaseUser | DemoUser

export interface AuthContextValue {
  user: AuthUser | null
  session: Session | null
  /** True until the session is known and the user's pantry setup has finished */
  loading: boolean
  /** Set when the first-use setup call failed and there is no saved household to fall back on. Pages that need a household must not render. */
  setupError: string | null
  retrySetup: () => void
  isDemoMode: boolean
  /** The signed-in user's household, or null in demo mode */
  householdId: string | null
  /** Asks the database for the user's household again and switches sync to it */
  refreshHousehold: () => Promise<string | null>
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: Error | null }>
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>
  signInDemo: () => void
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: Error | null }>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const demoUser = (): DemoUser => ({
  id: DEMO_USER.id,
  email: DEMO_USER.email,
  user_metadata: { display_name: DEMO_USER.displayName },
})

export function PantryAuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [setupError, setSetupError] = useState<string | null>(null)

  const isDemoMode = usePantryStore((s) => s.isDemoMode)
  const householdId = useDataModeStore((s) => s.householdId)

  // The setup call for the most recent user id. Token refreshes and repeated
  // auth events for the same user reuse it, so the database is called once.
  const setupRef = useRef<{ userId: string; promise: Promise<string>; done: boolean } | null>(null)
  // Counts session updates, so a slow setup call for an older session is ignored
  const latestRequestRef = useRef(0)

  // The stores load their saved data first. With AsyncStorage that takes a moment.
  useEffect(() => {
    let active = true
    void whenPantryDataReady().then(() => {
      if (active) setReady(true)
    })
    return () => {
      active = false
    }
  }, [])

  // Sign-up does not create pantry data in the database, because the other app
  // in this Supabase project shares the users table. This call creates the
  // user's profile, household and default shopping list if they are missing,
  // and returns the household id.
  const ensureUserSetup = useCallback((userId: string): Promise<string> => {
    const client = getSupabaseOrNull()
    if (!client) return Promise.reject(new Error(NOT_CONFIGURED_MESSAGE))
    if (setupRef.current?.userId === userId) return setupRef.current.promise

    const entry = {
      userId,
      done: false,
      promise: (async () => {
        const { data, error } = await client.rpc('ensure_user_setup')
        if (error) throw error
        if (typeof data !== 'string') throw new Error('ensure_user_setup returned no household')
        return data
      })(),
    }
    setupRef.current = entry
    entry.promise.then(
      () => {
        entry.done = true
      },
      () => {
        // Forget a failed call so the next attempt runs it again
        if (setupRef.current === entry) setupRef.current = null
      }
    )
    return entry.promise
  }, [])

  // Runs the setup for the session's user and switches the stores to their
  // household, then makes the session visible to the app. `loading` stays
  // true until then, so no page can read the household too early.
  const applySession = useCallback(
    async (next: Session | null) => {
      const request = ++latestRequestRef.current

      if (!next) {
        await enterDemoMode()
        if (request !== latestRequestRef.current) return
        setSession(null)
        setUser(null)
        setSetupError(null)
        setLoading(false)
        return
      }

      let failure: string | null = null
      let household: string | null = null
      try {
        household = await ensureUserSetup(next.user.id)
      } catch (err) {
        // Offline, but this device has the household from before: open with that
        household = await cachedHouseholdId(next.user.id)
        if (household) {
          console.warn('Could not reach Supabase. Opening the household saved on this device.', err)
        } else {
          console.error('Error setting up user:', err)
          failure = SETUP_ERROR_MESSAGE
        }
      }

      // A newer session update arrived while this one was waiting
      if (request !== latestRequestRef.current) return
      if (household) await enterCloudMode(next.user.id, household)
      if (request !== latestRequestRef.current) return

      setSession(next)
      setUser(next.user)
      setSetupError(failure)
      setLoading(false)
    },
    [ensureUserSetup]
  )

  // Makes any setup call that is still running leave the auth state alone
  const ignorePendingSetup = useCallback(() => {
    latestRequestRef.current++
  }, [])

  const retrySetup = () => {
    if (!session) return
    setSetupError(null)
    setLoading(true)
    void applySession(session)
  }

  useEffect(() => {
    if (!ready) return

    if (isDemoMode) {
      setUser(demoUser())
      setLoading(false)
      return
    }

    const client = getSupabaseOrNull()
    if (!client) {
      // Demo-only setup: nobody can sign in
      setUser(null)
      setLoading(false)
      return
    }

    // False once this effect is cleaned up, so late results are dropped
    let active = true

    void client.auth.getSession().then(({ data: { session } }) => {
      if (active) void applySession(session)
    })

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      // Show the loading state right away for a user who is not set up yet.
      // Otherwise a sign-in screen's redirect could render a page before setup ends.
      const setup = setupRef.current
      if (session && !(setup?.userId === session.user.id && setup.done)) {
        setLoading(true)
      }
      // Supabase holds its auth lock while this callback runs, and the setup call
      // waits for that lock. Start it after the callback returns to avoid a deadlock.
      setTimeout(() => {
        if (active) void applySession(session)
      }, 0)
    })

    return () => {
      active = false
      subscription.unsubscribe()
      ignorePendingSetup()
    }
  }, [ready, isDemoMode, applySession, ignorePendingSetup])

  const signUp = async (email: string, password: string, displayName: string) => {
    const client = getSupabaseOrNull()
    if (!client) return { error: new Error(NOT_CONFIGURED_MESSAGE) }
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        // The project's default Site URL belongs to the other app. Without this,
        // the confirmation link would send people there. The web app passes
        // its origin with a trailing slash: the allow-list entry is
        // "<origin>/**", which does not match the origin without a slash, and
        // Supabase then falls back to the Site URL without an error.
        emailRedirectTo: getConfig()?.emailRedirectTo,
        data: {
          display_name: displayName,
          // The shared email template uses this to pick the pantry wording
          app: 'pantry',
        },
      },
    })
    if (isExistingAccount(data, error)) {
      return { error: new Error(EXISTING_ACCOUNT_MESSAGE) }
    }
    return { error: error as Error | null }
  }

  const signIn = async (email: string, password: string) => {
    const client = getSupabaseOrNull()
    if (!client) return { error: new Error(NOT_CONFIGURED_MESSAGE) }
    const { error } = await client.auth.signInWithPassword({ email, password })
    return { error: error as Error | null }
  }

  const signInDemo = () => {
    usePantryStore.getState().enableDemoMode()
    setUser(demoUser())
  }

  const signOut = async () => {
    if (isDemoMode) {
      usePantryStore.getState().disableDemoMode()
      setUser(null)
      return
    }
    const client = getSupabaseOrNull()
    if (!client) return
    // Sign out of this device only. The default scope ends every session the
    // user has, which would also sign them out of the other app.
    await client.auth.signOut({ scope: 'local' })
  }

  const resetPassword = async (email: string) => {
    const client = getSupabaseOrNull()
    if (!client) return { error: new Error(NOT_CONFIGURED_MESSAGE) }
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: getConfig()?.passwordResetRedirectTo,
    })
    return { error: error as Error | null }
  }

  const value: AuthContextValue = {
    user,
    session,
    loading: loading || !ready,
    setupError,
    retrySetup,
    isDemoMode,
    householdId,
    refreshHousehold,
    signUp,
    signIn,
    signInDemo,
    signOut,
    resetPassword,
  }

  return createElement(AuthContext.Provider, { value }, children)
}

/** React hook: the sign-in state and actions. Must be inside PantryAuthProvider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within a PantryAuthProvider')
  }
  return context
}
