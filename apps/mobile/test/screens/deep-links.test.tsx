// Opening the app at a link while it is closed (a cold start). The link must survive the
// moment while sign-in is still loading, when the signed-in screens are locked.

import { router } from 'expo-router'
import { act, renderRouter, screen } from 'expo-router/testing-library'
import { usePantryStore } from '@pantry/data'
import { hideSnackbar } from '@/ui'
import { APP_DIR } from '../app'

afterEach(() => {
  hideSnackbar()
  usePantryStore.getState().disableDemoMode()
})

function eggsId() {
  return usePantryStore.getState().inventory.find((item) => item.name === 'Eggs')!.id
}

describe('in demo mode', () => {
  beforeEach(() => usePantryStore.getState().enableDemoMode())

  test('a link to Settings opens Settings', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/settings' })
    expect(await screen.findByText('Leave demo')).toBeOnTheScreen()
    expect(screen).toHavePathname('/settings')
  })

  test('a link to an item opens the item, with the Pantry list under it', async () => {
    const id = eggsId()
    await renderRouter(APP_DIR, { initialUrl: `/pantry/item/${id}` })
    expect(await screen.findByRole('button', { name: 'Used it all' })).toBeOnTheScreen()
    expect(screen).toHavePathname(`/pantry/item/${id}`)

    // Back goes to the list, not out of the app (unstable_settings.anchor in the Pantry tab).
    // Expo Router hands the link's params to the list too ("/pantry?id=..."). The list ignores them.
    await act(async () => router.back())
    expect(screen).toHavePathname('/pantry')
    expect(await screen.findByRole('button', { name: 'Add an item' })).toBeOnTheScreen()
  })

  test('a link to another tab opens that tab', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/check' })
    expect(await screen.findByPlaceholderText('Barcode number')).toBeOnTheScreen()
    expect(screen).toHavePathname('/check')
  })
})

test('signed out, a link to a signed-in screen goes to sign-in', async () => {
  await renderRouter(APP_DIR, { initialUrl: '/settings' })
  expect(await screen.findByRole('button', { name: 'Try the demo (no account needed)' })).toBeOnTheScreen()
  expect(screen).toHavePathname('/sign-in')
})
