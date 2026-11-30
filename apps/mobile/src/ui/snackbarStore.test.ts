import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as store from './snackbarStore'

// Vitest cannot load React Native itself. The store only uses it to announce messages to screen readers.
const announce = vi.hoisted(() => vi.fn())
vi.mock('react-native', () => ({ AccessibilityInfo: { announceForAccessibility: announce } }))
// Outside a component, useSnackbarMessage reads the store's snapshot directly
vi.mock('react', () => ({ useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => unknown) => getSnapshot() }))

/** The message on screen, as a screen would see it */
function current() {
  return store.useSnackbarMessage()
}

beforeEach(() => {
  vi.useFakeTimers()
  // The store keeps its message in module state. Start each test with nothing on screen.
  store.hideSnackbar()
  announce.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('snackbar store', () => {
  it('shows a message and announces it', () => {
    store.showSnackbar('Milk added')
    expect(current()).toMatchObject({ message: 'Milk added', action: undefined })
    expect(announce).toHaveBeenCalledWith('Milk added')
  })

  it('hides a plain message after 4 seconds', () => {
    store.showSnackbar('Milk added')
    vi.advanceTimersByTime(3999)
    expect(current()).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(current()).toBeNull()
  })

  it('keeps a message with a button for 6 seconds', () => {
    store.showSnackbar('Milk removed', { undo: () => {} })
    vi.advanceTimersByTime(5999)
    expect(current()).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(current()).toBeNull()
  })

  it('uses the duration it is given', () => {
    store.showSnackbar('Saved', { duration: 1000 })
    vi.advanceTimersByTime(1000)
    expect(current()).toBeNull()
  })

  it('turns `undo` into an Undo button', () => {
    const undo = vi.fn()
    store.showSnackbar('Milk removed', { undo })
    const action = current()?.action
    expect(action?.label).toBe('Undo')
    action?.onPress()
    expect(undo).toHaveBeenCalledOnce()
  })

  it('prefers `action` over `undo`', () => {
    const onPress = vi.fn()
    store.showSnackbar('Added to list', { undo: () => {}, action: { label: 'View list', onPress } })
    expect(current()?.action).toEqual({ label: 'View list', onPress })
  })

  it('replaces the message on screen with a newer one, without running the old onHide', () => {
    const firstHide = vi.fn()
    store.showSnackbar('First', { onHide: firstHide })
    const firstId = current()!.id
    store.showSnackbar('Second')
    expect(current()).toMatchObject({ message: 'Second' })
    expect(current()!.id).toBeGreaterThan(firstId)
    expect(firstHide).not.toHaveBeenCalled()
    // The first message's timer no longer hides anything
    vi.advanceTimersByTime(3999)
    expect(current()).toMatchObject({ message: 'Second' })
  })

  it('runs onHide when the time is up or when hidden by hand', () => {
    const onHide = vi.fn()
    store.showSnackbar('Timed', { onHide })
    vi.advanceTimersByTime(4000)
    expect(onHide).toHaveBeenCalledOnce()

    const onHide2 = vi.fn()
    store.showSnackbar('By hand', { onHide: onHide2 })
    store.hideSnackbar()
    expect(current()).toBeNull()
    expect(onHide2).toHaveBeenCalledOnce()
    // Its timer does not run onHide a second time
    vi.advanceTimersByTime(10_000)
    expect(onHide2).toHaveBeenCalledOnce()
  })

  it('hides by id only when that message is still on screen', () => {
    store.showSnackbar('Old')
    const oldId = current()!.id
    store.showSnackbar('New')
    store.hideSnackbar(oldId)
    expect(current()).toMatchObject({ message: 'New' })
    store.hideSnackbar(current()!.id)
    expect(current()).toBeNull()
  })

  it('does nothing when hiding with no message on screen', () => {
    expect(() => store.hideSnackbar()).not.toThrow()
    expect(current()).toBeNull()
  })
})
