// Sets up @pantry/data for the phone. The root layout imports this file
// first, so it runs before any screen renders.
//
// - Storage: AsyncStorage for the stores, the sync outbox and the Supabase session.
// - Ids: expo-crypto's randomUUID.
// - Sync: the sync engine pauses token refresh in the background and syncs
//   when the app comes back to the foreground or the network returns.

// supabase-js needs a full URL implementation. Load it before anything else.
import 'react-native-url-polyfill/auto'

import AsyncStorage from '@react-native-async-storage/async-storage'
import NetInfo from '@react-native-community/netinfo'
import { randomUUID } from 'expo-crypto'
import { AppState } from 'react-native'
import { configurePantryData, setAppActive, syncNow, type KeyValueStorage } from '@pantry/data'
import { env } from './env'

// AsyncStorage can fail (disk full, a value over Android's size limit). A
// failed save should not crash the app, so errors are logged and reads return null.
const deviceStorage: KeyValueStorage = {
  getItem: async (key) => {
    try {
      return await AsyncStorage.getItem(key)
    } catch (error) {
      console.warn(`Could not read ${key} on this device:`, error)
      return null
    }
  },
  setItem: async (key, value) => {
    try {
      await AsyncStorage.setItem(key, value)
    } catch (error) {
      console.warn(`Could not save ${key} on this device:`, error)
    }
  },
  removeItem: async (key) => {
    try {
      await AsyncStorage.removeItem(key)
    } catch {
      // Nothing to do
    }
  },
}

if (!env.supabaseUrl || !env.supabaseKey) {
  console.warn(
    'Supabase settings not found. Running in demo mode with data on this device only.\n' +
      'To sign in and sync, set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the repo-root .env.local ' +
      '(or EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY), then restart Expo.'
  )
}

configurePantryData({
  supabaseUrl: env.supabaseUrl,
  supabaseKey: env.supabaseKey,
  storage: deviceStorage,
  authStorage: deviceStorage,
  newId: () => randomUUID(),
  // Email links open the web app: the phone app has no web page to land on.
  // Keep the trailing slash: the allowed redirect is "<origin>/**". Without a
  // web URL, Supabase uses the project's default Site URL.
  emailRedirectTo: env.webUrl ? `${env.webUrl}/` : undefined,
  passwordResetRedirectTo: env.webUrl ? `${env.webUrl}/reset-password` : undefined,
  // There is no URL bar to read a session from
  detectSessionInUrl: false,
  // React Native has no navigator.locks
  useProcessLock: true,
  offContactEmail: env.offContactEmail,
})

// supabase-js does not refresh the session on its own outside a browser.
// Start it now if the app opened in the foreground, then follow AppState.
setAppActive(AppState.currentState === 'active')
AppState.addEventListener('change', (state) => {
  setAppActive(state === 'active')
})

// When the network comes back, load the household again and send waiting changes.
let wasOnline: boolean | null = null
NetInfo.addEventListener((state) => {
  const online = state.isConnected === true && state.isInternetReachable !== false
  if (online && wasOnline === false) void syncNow()
  wasOnline = online
})
