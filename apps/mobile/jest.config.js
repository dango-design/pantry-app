// Component tests for the phone app: `npm run test:mobile` from the repo root.
// They render screens and shared UI with React Native Testing Library, on jest-expo's
// React Native preset (no device or emulator). Files are named *.test.tsx.
// Plain logic tests (*.test.ts) run in Vitest instead, with `npm test`.

const path = require('node:path')
const { resolveBabelOptions } = require('jest-expo/src/resolveBabelOptions')

const jestExpoDir = path.dirname(require.resolve('jest-expo/package.json'))

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  rootDir: __dirname,
  testMatch: ['<rootDir>/{app,src,test}/**/*.test.tsx'],
  // Reanimated 4 and Worklets run their web code in Jest. Their resolver picks those files.
  resolver: 'react-native-reanimated/jest/resolver',
  setupFilesAfterEnv: ['<rootDir>/test/jest-setup.ts'],
  // The screen tests render the whole app. With an empty Jest cache, the first one in each file
  // waits while Babel transforms every route and React Native, Expo and expo-router: about 6 s on
  // a laptop and 15-20 s on a CI runner, against under 1 s with a warm cache. CI keeps the cache
  // between runs (see .github/workflows/ci.yml), but a new package-lock.json starts it over.
  // Jest's default of 5 s per test is too tight for that. See also asyncUtilTimeout in jest-setup.ts.
  testTimeout: 30_000,
  transform: {
    // jest-expo's own Babel setup (babel-preset-expo, as Metro uses), plus one plugin so the
    // screens loaded with React.lazy(() => import(...)) work. See test/babel-dynamic-import.js.
    '\\.[jt]sx?$': [
      require.resolve('babel-jest', { paths: [jestExpoDir] }),
      { ...resolveBabelOptions(__dirname), plugins: [require.resolve('./test/babel-dynamic-import.js')] },
    ],
  },
  moduleNameMapper: {
    // "@/ui" means src/ui, as in tsconfig.json
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // jest-expo's list, plus @react-native-async-storage, whose Jest mock is untranspiled.
  // The workspace packages (@pantry/*, @allergy/*) resolve to packages/ outside node_modules,
  // so they are always transformed.
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|@react-native-async-storage|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
}
