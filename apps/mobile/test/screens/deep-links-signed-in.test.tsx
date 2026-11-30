// Opening the app at a link while it is closed, for someone with an account. On a phone,
// sign-in waits for Supabase: first the saved session, then the household setup call. These
// tests replace useAuth() so they can step through that startup by hand: loading, then the
// result. The stores hold the demo household's data so the screens have something to show.

import { act, renderRouter, screen } from 'expo-router/testing-library'
import type { AuthContextValue } from '@pantry/data'
import { usePantryStore } from '@pantry/data'
import { hideSnackbar } from '@/ui'
import { APP_DIR } from '../app'

type FakeAuth = Pick<AuthContextValue, 'user' | 'loading' | 'setupError'>

const SIGNED_IN_USER = { id: 'user-1', email: 'sam@example.com', user_metadata: { display_name: 'Sam' } }

let mockAuth: FakeAuth = { user: null, loading: true, setupError: null }
const mockListeners = new Set<() => void>()

jest.mock('@pantry/data', () => {
  const actual = jest.requireActual('@pantry/data')
  const { useSyncExternalStore } = jest.requireActual('react')
  return {
    ...actual,
    // The real provider would start Supabase. The fake one only passes children through.
    PantryAuthProvider: ({ children }: { children: React.ReactNode }) => children,
    useAuth: () => {
      const auth = useSyncExternalStore(
        (listener: () => void) => {
          mockListeners.add(listener)
          return () => mockListeners.delete(listener)
        },
        () => mockAuth
      )
      return { ...auth, isDemoMode: false, householdId: 'household-1' }
    },
  }
})

/** Changes what useAuth() returns, as the real provider would when sign-in moves on */
async function setAuth(next: Partial<FakeAuth>) {
  await act(async () => {
    mockAuth = { ...mockAuth, ...next }
    mockListeners.forEach((listener) => listener())
  })
}

beforeEach(() => {
  mockAuth = { user: null, loading: true, setupError: null }
  usePantryStore.getState().enableDemoMode()
})

afterEach(() => {
  hideSnackbar()
  usePantryStore.getState().disableDemoMode()
})

function eggsId() {
  return usePantryStore.getState().inventory.find((item) => item.name === 'Eggs')!.id
}

test('a link to an item opens the item once sign-in finishes', async () => {
  const id = eggsId()
  await renderRouter(APP_DIR, { initialUrl: `/pantry/item/${id}` })
  expect(screen.getByText('Opening your pantry…')).toBeOnTheScreen()

  await setAuth({ user: SIGNED_IN_USER as AuthContextValue['user'], loading: false })

  expect(await screen.findByRole('button', { name: 'Used it all' })).toBeOnTheScreen()
  expect(screen).toHavePathname(`/pantry/item/${id}`)
})

test('a link to another tab opens that tab once sign-in finishes', async () => {
  await renderRouter(APP_DIR, { initialUrl: '/check' })
  await setAuth({ user: SIGNED_IN_USER as AuthContextValue['user'], loading: false })

  expect(await screen.findByPlaceholderText('Barcode number')).toBeOnTheScreen()
  expect(screen).toHavePathname('/check')
})

test('if there is no saved session, the link goes to sign-in instead', async () => {
  await renderRouter(APP_DIR, { initialUrl: `/pantry/item/${eggsId()}` })
  await setAuth({ user: null, loading: false })

  expect(await screen.findByRole('button', { name: 'Try the demo (no account needed)' })).toBeOnTheScreen()
  expect(screen).toHavePathname('/sign-in')
})

test('loading again later (setup retried) keeps the open screen', async () => {
  const id = eggsId()
  await renderRouter(APP_DIR, { initialUrl: `/pantry/item/${id}` })
  await setAuth({ user: SIGNED_IN_USER as AuthContextValue['user'], loading: false })
  expect(await screen.findByRole('button', { name: 'Used it all' })).toBeOnTheScreen()

  await setAuth({ loading: true })
  expect(screen.getByText('Opening your pantry…')).toBeOnTheScreen()
  await setAuth({ loading: false })

  expect(screen.queryByText('Opening your pantry…')).not.toBeOnTheScreen()
  expect(screen).toHavePathname(`/pantry/item/${id}`)
})
