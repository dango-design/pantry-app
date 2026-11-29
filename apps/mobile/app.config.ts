// Expo app config. Expo CLI runs this file in Node when it starts the dev
// server or builds the app, so it can read files and environment variables.
//
// Supabase settings come from, in order:
//   1. EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
//      (shell, or apps/mobile/.env.local, which Expo CLI loads itself)
//   2. VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY in the repo-root
//      .env.local, the file the web app already uses
// They reach the app through `extra`, read in src/env.ts. With neither set,
// the app runs in demo mode only. Only the publishable key goes here: it is
// made to ship inside apps. Never put a secret key in this file or in extra.

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'
import type { ConfigContext, ExpoConfig } from 'expo/config'

/** Reads KEY=value lines from a .env file. A missing file gives an empty object. */
function readEnvFile(file: string): Record<string, string | undefined> {
  if (!existsSync(file)) return {}
  return parseEnv(readFileSync(file, 'utf8'))
}

/** The first value that is a non-empty string, trimmed. */
function firstSet(...values: Array<string | undefined>): string | undefined {
  for (const value of values) {
    const trimmed = value?.trim()
    if (trimmed) return trimmed
  }
  return undefined
}

const BRAND = '#2F2F33'

export default ({ config }: ConfigContext): ExpoConfig => {
  const rootEnv = readEnvFile(path.resolve(__dirname, '../../.env.local'))
  const env = process.env

  const extra = {
    supabaseUrl: firstSet(env.EXPO_PUBLIC_SUPABASE_URL, rootEnv.VITE_SUPABASE_URL, env.VITE_SUPABASE_URL),
    supabaseKey: firstSet(
      env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      rootEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
      env.VITE_SUPABASE_PUBLISHABLE_KEY
    ),
    // The deployed web app. Sign-up confirmation and password reset emails link there.
    webUrl: firstSet(env.EXPO_PUBLIC_WEB_URL),
    offContactEmail: firstSet(env.EXPO_PUBLIC_OFF_CONTACT_EMAIL, rootEnv.VITE_OFF_CONTACT_EMAIL, env.VITE_OFF_CONTACT_EMAIL),
  }

  return {
    ...config,
    name: 'Pantry',
    slug: 'pantry',
    scheme: 'pantry',
    version: '0.1.0',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    icon: './assets/icon.png',
    ios: {
      bundleIdentifier: 'app.dango.pantry',
      supportsTablet: false,
    },
    android: {
      package: 'app.dango.pantry',
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: BRAND,
      },
      predictiveBackGestureEnabled: false,
      // The default, written out. The app draws edge-to-edge (always on in SDK 58), so Android does
      // not resize the window for the keyboard anyway; Screen and BottomSheet pad for it themselves
      // (src/ui/KeyboardAvoider.tsx). Never set 'pan': the window would move up as well as pad.
      // Expo Go ignores this; it applies to a standalone build.
      softwareKeyboardLayoutMode: 'resize',
    },
    plugins: [
      'expo-router',
      'expo-status-bar',
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          imageWidth: 120,
          backgroundColor: BRAND,
        },
      ],
      // These two only set the permission text shown in a standalone build.
      // Expo Go asks with its own text and ignores them.
      [
        'expo-camera',
        {
          cameraPermission: 'Pantry uses the camera to scan barcodes and photograph groceries and receipts.',
          recordAudioAndroid: false,
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission: 'Pantry lets you pick a photo of groceries or a receipt.',
          cameraPermission: 'Pantry uses the camera to photograph groceries and receipts.',
        },
      ],
    ],
    experiments: {
      // Off: route paths are plain strings, and type-checking needs no generated route file
      typedRoutes: false,
    },
    extra,
  }
}
