// Renders the whole phone app (every file in app/) in memory with expo-router's test renderer.
// No device, no Metro: screens, layouts and the data layer run in Jest, in demo mode.

import path from 'path'
import { renderRouter, screen, testRouter } from 'expo-router/testing-library'
import { usePantryStore } from '@pantry/data'

const APP_DIR = path.join(__dirname, '../app')

/**
 * Opens the app in demo mode with the demo household's data, then goes to `url`.
 *
 * It lands on the Pantry tab first and navigates from there. Opening straight at another URL
 * does not work: while sign-in is loading, the signed-in screens are locked (Stack.Protected in
 * app/_layout.tsx), so the router falls back to "/" and then to the Pantry tab.
 */
export async function openApp(url = '/pantry') {
  usePantryStore.getState().enableDemoMode()
  const result = await renderRouter(APP_DIR, { initialUrl: '/pantry' })
  await screen.findByRole('button', { name: 'Add an item' })
  if (url !== '/pantry') await testRouter.push(url)
  return result
}

/** Opens the app signed out, at the sign-in screen */
export async function openSignedOut() {
  return renderRouter(APP_DIR, { initialUrl: '/' })
}
