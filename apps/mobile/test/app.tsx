// Renders the whole phone app (every file in app/) in memory with expo-router's test renderer.
// No device, no Metro: screens, layouts and the data layer run in Jest, in demo mode.

import path from 'path'
import { renderRouter, screen, waitFor } from 'expo-router/testing-library'
import { usePantryStore } from '@pantry/data'

export const APP_DIR = path.join(__dirname, '../app')

/** Opens the app at `url` in demo mode, with the demo household's data, as a link would */
export async function openApp(url = '/pantry') {
  usePantryStore.getState().enableDemoMode()
  const result = await renderRouter(APP_DIR, { initialUrl: url })
  // The root layout shows this until the first sign-in check is done and the screens mount
  await waitFor(() => expect(screen.queryByText('Opening your pantry…')).not.toBeOnTheScreen())
  expect(screen).toHavePathname(url)
  return result
}

/** Opens the app signed out, at the sign-in screen */
export async function openSignedOut() {
  return renderRouter(APP_DIR, { initialUrl: '/' })
}
