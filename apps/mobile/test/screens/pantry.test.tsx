// The Pantry tab, rendered through the real app: its routes, layouts and data layer in demo mode.

import { screen } from 'expo-router/testing-library'
import { userEvent } from '@testing-library/react-native'
import { usePantryStore } from '@pantry/data'
import { hideSnackbar } from '@/ui'
import { openApp, openSignedOut } from '../app'

afterEach(() => {
  hideSnackbar()
  usePantryStore.getState().disableDemoMode()
})

test('starts at sign-in and opens the Pantry tab from "Try the demo"', async () => {
  const user = userEvent.setup()
  await openSignedOut()

  expect(await screen.findByRole('button', { name: 'Try the demo (no account needed)' })).toBeOnTheScreen()
  expect(screen).toHavePathname('/sign-in')

  await user.press(screen.getByRole('button', { name: 'Try the demo (no account needed)' }))

  expect(await screen.findByRole('button', { name: 'Add an item' })).toBeOnTheScreen()
  expect(screen).toHavePathname('/pantry')
})

test('adds an item from the Add screen', async () => {
  const user = userEvent.setup()
  await openApp()

  await user.press(screen.getByRole('button', { name: 'Add an item' }))
  expect(screen).toHavePathname('/pantry/add')

  await user.type(await screen.findByLabelText('Name of item'), 'Oat milk')
  await user.press(screen.getAllByRole('button', { name: 'Save' })[0])

  expect(await screen.findByText(/Oat milk.* added to your pantry/)).toBeOnTheScreen()
  expect(screen).toHavePathname('/pantry')
  expect(usePantryStore.getState().inventory.some((item) => item.name === 'Oat milk')).toBe(true)

  // And the Pantry screen lists it
  await user.type(screen.getByPlaceholderText(/^Search \d+ items$/), 'Oat')
  expect(await screen.findByText('Oat milk')).toBeOnTheScreen()
})

test('Undo on the message takes the new item back out', async () => {
  const user = userEvent.setup()
  await openApp()
  const before = usePantryStore.getState().inventory.length

  await user.press(screen.getByRole('button', { name: 'Add an item' }))
  await user.type(await screen.findByLabelText('Name of item'), 'Oat milk')
  await user.press(screen.getAllByRole('button', { name: 'Save' })[0])
  expect(usePantryStore.getState().inventory).toHaveLength(before + 1)

  await user.press(await screen.findByRole('button', { name: 'Undo' }))
  expect(usePantryStore.getState().inventory).toHaveLength(before)
  expect(screen.queryByText(/added to your pantry/)).not.toBeOnTheScreen()
})

test('Save stays disabled until the item has a name', async () => {
  const user = userEvent.setup()
  await openApp('/pantry/add')
  const save = screen.getAllByRole('button', { name: 'Save' })[0]
  expect(save).toBeDisabled()
  await user.type(screen.getByLabelText('Name of item'), 'Rice')
  expect(screen.getAllByRole('button', { name: 'Save' })[0]).toBeEnabled()
})
