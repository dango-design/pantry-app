// Every tab and Settings render through the real app in demo mode, with the demo household's data.
// A screen that throws while rendering fails here. Flows inside a tab have their own files.

import { act, screen, testRouter } from 'expo-router/testing-library'
import { userEvent } from '@testing-library/react-native'
import { usePantryStore } from '@pantry/data'
import { hideSnackbar } from '@/ui'
import { openApp } from '../app'

afterEach(() => {
  hideSnackbar()
  usePantryStore.getState().disableDemoMode()
})

test('Pantry: lists the demo items and searches them', async () => {
  const user = userEvent.setup()
  await openApp('/pantry')
  const search = await screen.findByPlaceholderText(/^Search \d+ items$/)
  await user.type(search, 'Eggs')
  expect(await screen.findByText('Eggs')).toBeOnTheScreen()
})

test('Pantry: opens an item', async () => {
  await openApp()
  const eggs = usePantryStore.getState().inventory.find((item) => item.name === 'Eggs')!
  await testRouter.push(`/pantry/item/${eggs.id}`)
  expect(await screen.findByRole('button', { name: 'Used it all' })).toBeOnTheScreen()
  expect(screen.getByText('Keep in stock')).toBeOnTheScreen()
})

test('Pantry: an item that is gone shows "Item not found"', async () => {
  await openApp('/pantry/item/no-such-item')
  expect(await screen.findByText('Item not found')).toBeOnTheScreen()
})

test('Plan: shows the week and links to recipes', async () => {
  const user = userEvent.setup()
  await openApp('/plan')
  expect(await screen.findByText('This week')).toBeOnTheScreen()
  expect(screen.getByText('Shop for this week')).toBeOnTheScreen()
  await user.press(screen.getByRole('button', { name: 'Recipes' }))
  expect(screen).toHavePathname('/plan/recipes')
})

test('Shopping: shows the demo list', async () => {
  await openApp('/shopping')
  expect(await screen.findByRole('button', { name: 'List options' })).toBeOnTheScreen()
  expect(screen.queryByText('Your shopping list is empty')).not.toBeOnTheScreen()
})

test('Shopping: an empty list says so', async () => {
  await openApp()
  // Nothing in the pantry either, or the list suggests things to buy again
  await act(async () => usePantryStore.setState({ shoppingList: [], staples: [], inventory: [] }))
  await testRouter.push('/shopping')
  expect(await screen.findByText('Your shopping list is empty')).toBeOnTheScreen()
})

test('Check: offers to check a barcode by number', async () => {
  await openApp('/check')
  expect(await screen.findByPlaceholderText('Barcode number')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled()
})

test('Settings: shows the demo account and a way out of it', async () => {
  await openApp('/settings')
  expect(await screen.findByText('Leave demo')).toBeOnTheScreen()
  expect(screen.getByText('Demo household')).toBeOnTheScreen()
})
