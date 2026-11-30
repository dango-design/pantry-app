import { defineConfig } from 'vitest/config'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import path from 'path'
import { chromiumExecutablePath } from './scripts/chromium-path'

const executablePath = chromiumExecutablePath()
const webRoot = path.join(__dirname, 'apps/web')
const mobileRoot = path.join(__dirname, 'apps/mobile')

// Four projects:
// - unit: Node tests for the shared packages (packages/*), the web app's logic (apps/web/src),
//   and the RLS tests that run on PGlite (supabase/tests/rls.test.ts). `npm test` runs this one and mobile.
// - mobile: Node tests for the phone app's logic (apps/mobile/src/**/*.test.ts). A separate project
//   because "@/..." means apps/mobile/src there. Tests that render components (*.test.tsx) run in
//   Jest instead: `npm run test:mobile`, configured in apps/mobile/jest.config.js.
// - storybook: renders every story in apps/web/src in headless Chromium and runs its play function.
//   A story that throws, or whose play function fails, fails the run. `npm run test:stories`.
// - db: tests against a local Supabase stack (migrations, row-level security, functions, edge
//   functions). Needs Docker and `npm run db:start` first. `npm run test:db`. See supabase/tests/README.md.
export default defineConfig({
  resolve: {
    alias: {
      // The web app's own "@/..." imports. Packages do not use this alias.
      '@': path.join(webRoot, 'src'),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: [
            'packages/*/test/**/*.test.ts',
            'packages/*/src/**/*.test.ts',
            'apps/web/src/**/*.test.ts',
            // Runs the migrations in PGlite, so it needs no Docker
            'supabase/tests/rls.test.ts',
          ],
          testTimeout: 30_000,
        },
      },
      {
        // Not `extends: true`: the root "@" alias points at the web app
        resolve: {
          alias: {
            '@': path.join(mobileRoot, 'src'),
            // React Native's own source is Flow, which Node cannot run. See the stub for what it has.
            'react-native': path.join(mobileRoot, 'test/react-native-stub.ts'),
          },
        },
        test: {
          name: 'mobile',
          root: mobileRoot,
          include: ['src/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'db',
          include: ['supabase/tests/**/*.test.ts'],
          exclude: ['supabase/tests/rls.test.ts'],
          globalSetup: ['supabase/tests/global-setup.ts'],
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      {
        extends: true,
        // Run from apps/web, and load its PostCSS config so Tailwind styles the stories
        root: webRoot,
        css: { postcss: webRoot },
        plugins: [storybookTest({ configDir: path.join(webRoot, '.storybook') })],
        // Pre-bundled up front. Otherwise Vite finds it mid-run on a cold cache (as in CI),
        // reloads the browser, and the stories loading at that moment fail to import.
        optimizeDeps: { include: ['react/jsx-dev-runtime'] },
        test: {
          name: 'storybook',
          setupFiles: ['.storybook/vitest.setup.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({ launchOptions: executablePath ? { executablePath } : {} }),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
})
