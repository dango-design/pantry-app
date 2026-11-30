// What the phone app's logic tests see as 'react-native' (see the mobile project in vitest.config.ts).
// Vitest runs in Node and cannot load React Native itself: its source is written in Flow.
// These are the few parts the logic files touch, doing nothing. A test that needs to check a
// call mocks 'react-native' with vi.mock. Tests that render components run in Jest instead.

export const AccessibilityInfo = {
  announceForAccessibility: (_message: string) => {},
}

export const Alert = {
  alert: (..._args: unknown[]) => {},
}

export const Linking = {
  openSettings: async () => {},
  openURL: async (_url: string) => {},
}

export const Platform = {
  OS: 'android' as const,
  select: <T,>(options: { android?: T; default?: T }) => options.android ?? options.default,
}
