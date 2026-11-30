// What a screen reader is told about the note under the quick-add field, which says why an item
// was not added.

import { act, render, screen, userEvent } from '@testing-library/react-native'
import { AccessibilityInfo, Platform } from 'react-native'
import { usePantryStore } from '@pantry/data'
import { describeStock } from '@pantry/core/pantryMatch'
import { QuickAddBar } from './QuickAddBar'

// Tests run as iOS unless they change Platform.OS.
// announceQueued is the note. announce is the "Added ..." message after a successful add.
const announceQueued = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')

beforeEach(() => {
  usePantryStore.getState().enableDemoMode()
  usePantryStore.setState({ inventory: [], shoppingList: [], staples: [] })
  announceQueued.mockClear()
  announce.mockClear()
})

afterEach(() => {
  usePantryStore.getState().disableDemoMode()
})

function putOnList(name: string) {
  usePantryStore.getState().addShoppingItem({
    shoppingListId: 'demo-list',
    name,
    category: 'dairy',
    isChecked: false,
    source: 'manual',
    priority: 'normal',
  })
}

function putAtHome(name: string) {
  return usePantryStore.getState().addItem({
    householdId: 'household',
    name,
    category: 'dairy',
    quantity: 6,
    quantityUnit: 'count',
    originalQuantity: 6,
    storageLocation: 'fridge',
    purchaseDate: '2026-01-01',
    expirationDate: '2099-01-01',
    expirationSource: 'calculated',
    freshnessScore: 100,
    tags: [],
    addedBy: 'user',
    addedVia: 'manual',
    status: 'active',
  })
}

/** Types the name into the field and presses the + button */
async function tryToAdd(name: string) {
  const user = userEvent.setup()
  const field = screen.getByLabelText('Item to add to your shopping list')
  await user.clear(field)
  await user.type(field, name)
  await user.press(screen.getByRole('button', { name: 'Add to shopping list' }))
}

test('on iOS the "already on your list" note is announced once, behind any current speech', async () => {
  putOnList('Oat milk')
  await render(<QuickAddBar />)
  expect(announceQueued).not.toHaveBeenCalled()

  await tryToAdd('Oat milk')

  expect(screen.getByText('Already on your list')).toBeOnTheScreen()
  expect(announceQueued.mock.calls).toEqual([['Already on your list', { queue: true }]])
  expect(announce).not.toHaveBeenCalled()
})

test('on iOS the "at home" note is announced with its detail line', async () => {
  const eggs = putAtHome('Eggs')
  await render(<QuickAddBar />)

  await tryToAdd('Eggs')

  const detail = describeStock(eggs)
  expect(screen.getByText('You have Eggs at home')).toBeOnTheScreen()
  expect(screen.getByText(detail)).toBeOnTheScreen()
  expect(announceQueued.mock.calls).toEqual([[`You have Eggs at home, ${detail}`, { queue: true }]])
})

test('on iOS the note is announced again only when it appears again', async () => {
  putOnList('Oat milk')
  await render(<QuickAddBar />)
  await tryToAdd('Oat milk')

  // The list changes while the note is up, so the bar renders again with the same note
  await act(async () => putOnList('Bread'))
  expect(screen.getByText('Already on your list')).toBeOnTheScreen()
  expect(announceQueued).toHaveBeenCalledTimes(1)

  // Typing takes the note away. Trying again brings it back.
  await tryToAdd('Oat milk')
  expect(announceQueued).toHaveBeenCalledTimes(2)
  expect(announceQueued).toHaveBeenLastCalledWith('Already on your list', { queue: true })
})

test('"Add anyway" announces only that the item was added', async () => {
  putOnList('Oat milk')
  await render(<QuickAddBar />)
  await tryToAdd('Oat milk')
  announceQueued.mockClear()

  await userEvent.setup().press(screen.getByRole('button', { name: 'Add anyway' }))

  expect(announce.mock.calls).toEqual([['Added Oat milk to your shopping list']])
  expect(announceQueued).not.toHaveBeenCalled()
})

test('on Android the app does not announce the note, so TalkBack reads the live region only once', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'android')
  try {
    putOnList('Oat milk')
    await render(<QuickAddBar />)

    // Adds with the keyboard's enter key: pressing a button here would run Android's native ripple
    await userEvent.setup().type(screen.getByLabelText('Item to add to your shopping list'), 'Oat milk', { submitEditing: true })

    expect(screen.getByText('Already on your list')).toBeOnTheScreen()
    expect(announceQueued).not.toHaveBeenCalled()
    expect(announce).not.toHaveBeenCalled()
  } finally {
    os.restore()
  }
})
