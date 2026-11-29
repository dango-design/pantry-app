// The snackbar's message: one at a time, for the whole app, hidden after a few seconds.
// It lives outside React, so a screen can show a message and then go back: the screen underneath
// shows the same message (with its Undo still working). Render <Snackbar /> on each screen that
// should show messages.

import { useSyncExternalStore } from 'react'
import { AccessibilityInfo } from 'react-native'

export interface SnackbarAction {
  label: string
  onPress: () => void
}

export interface SnackbarOptions {
  /** Shows an "Undo" button that runs this */
  undo?: () => void
  /** A button with another label, such as "View pantry". Use instead of `undo`. */
  action?: SnackbarAction
  /** How long the message stays, in milliseconds. Default 4000, or 6000 with a button. */
  duration?: number
  /** Runs when the message goes away: its time is up, its button was tapped, or hideSnackbar(). Not when a newer message replaces it. */
  onHide?: () => void
}

export interface SnackbarMessage {
  /** Goes up with each message */
  id: number
  message: string
  action?: SnackbarAction
  onHide?: () => void
}

let current: SnackbarMessage | null = null
let hideTimer: ReturnType<typeof setTimeout> | null = null
let nextId = 1
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

/** Shows a message, replacing the one on screen. */
export function showSnackbar(message: string, options: SnackbarOptions = {}): void {
  const action = options.action ?? (options.undo ? { label: 'Undo', onPress: options.undo } : undefined)
  const id = nextId++
  current = { id, message, action, onHide: options.onHide }
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = setTimeout(() => hideSnackbar(id), options.duration ?? (action ? 6000 : 4000))
  AccessibilityInfo.announceForAccessibility(message)
  emit()
}

/** Hides the message. With an id, only if that message is still the one on screen. */
export function hideSnackbar(id?: number): void {
  if (!current || (id !== undefined && current.id !== id)) return
  const { onHide } = current
  if (hideTimer) clearTimeout(hideTimer)
  hideTimer = null
  current = null
  emit()
  onHide?.()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return current
}

/** The message on screen, or null */
export function useSnackbarMessage(): SnackbarMessage | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
