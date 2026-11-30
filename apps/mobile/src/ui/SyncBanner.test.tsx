import { router } from 'expo-router'
import { render, screen, userEvent } from '@testing-library/react-native'
import { pretendSignedIn, resetDataMode, setSync } from '../../test/data'
import { SyncBanner } from './SyncBanner'

afterEach(async () => {
  await resetDataMode()
  jest.restoreAllMocks()
})

describe('SyncBanner', () => {
  test('shows nothing in demo mode, even when offline', async () => {
    await setSync({ status: 'offline', pending: 2 })
    await render(<SyncBanner />)
    expect(screen.queryByRole('button')).not.toBeOnTheScreen()
  })

  test.each(['idle', 'syncing'] as const)('shows nothing when signed in and %s', async (status) => {
    await pretendSignedIn()
    await setSync({ status })
    await render(<SyncBanner />)
    expect(screen.queryByRole('button')).not.toBeOnTheScreen()
  })

  test('offline with nothing waiting: says it shows what is saved on the phone', async () => {
    await pretendSignedIn()
    await setSync({ status: 'offline', pending: 0 })
    await render(<SyncBanner />)
    expect(screen.getByText("Offline. Showing what was saved on this phone.")).toBeOnTheScreen()
  })

  test('offline with changes waiting: counts them', async () => {
    await pretendSignedIn()
    await setSync({ status: 'offline', pending: 1 })
    await render(<SyncBanner />)
    expect(screen.getByText("Offline. 1 change will sync when you're back online.")).toBeOnTheScreen()

    await setSync({ pending: 3 })
    expect(await screen.findByText("Offline. 3 changes will sync when you're back online.")).toBeOnTheScreen()
  })

  test('error: shows the problem the sync reported', async () => {
    await pretendSignedIn()
    await setSync({ status: 'error', lastError: 'The recipes table does not exist yet.' })
    await render(<SyncBanner />)
    expect(screen.getByText('The recipes table does not exist yet.')).toBeOnTheScreen()
  })

  test('error with no message: says to tap for details', async () => {
    await pretendSignedIn()
    await setSync({ status: 'error', lastError: null })
    await render(<SyncBanner />)
    expect(screen.getByText('Some changes could not be saved. Tap for details.')).toBeOnTheScreen()
  })

  test('appears and goes away as the status changes', async () => {
    await pretendSignedIn()
    await render(<SyncBanner />)
    expect(screen.queryByRole('button')).not.toBeOnTheScreen()

    await setSync({ status: 'offline' })
    expect(await screen.findByRole('button')).toBeOnTheScreen()

    await setSync({ status: 'idle' })
    expect(screen.queryByRole('button')).not.toBeOnTheScreen()
  })

  test('opens Settings when tapped', async () => {
    const push = jest.spyOn(router, 'push').mockImplementation(() => {})
    await pretendSignedIn()
    await setSync({ status: 'offline' })
    await render(<SyncBanner />)
    await userEvent.setup().press(screen.getByRole('button'))
    expect(push).toHaveBeenCalledWith('/settings')
  })
})
