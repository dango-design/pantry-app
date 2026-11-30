// Runs before every component test file (see jest.config.js).

import '@testing-library/react-native/matchers'
import { configure } from '@testing-library/react-native'

// findBy* and waitFor give up after 1 s by default. A screen rendered through the whole app can
// take longer than that on a CI runner, so they wait up to 5 s. A missing element still fails.
configure({ asyncUtilTimeout: 5_000 })

// Native modules that have no JavaScript version. Their packages ship these mocks for Jest.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('@react-native-community/netinfo', () => jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock'))

// Warnings that are expected in tests and would hide real ones. Everything else still prints.
const EXPECTED_WARNINGS = [
  // src/data.ts: tests run without Supabase settings, in demo mode, on purpose
  'Supabase settings not found',
  // Reanimated's dev-only check sees `style={{ flex: segment.value }}` in SummaryTile and takes the
  // plain `.value` property for a shared value. It is not one.
  "It looks like you might be using shared value's .value inside reanimated inline style",
]
const warn = console.warn
jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
  const text = String(args[0])
  if (EXPECTED_WARNINGS.some((expected) => text.includes(expected))) return
  warn(...args)
})
