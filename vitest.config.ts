import { defineConfig } from 'vitest/config'
import path from 'path'

// One config for every Node test in the repo: the shared packages (packages/*),
// the web app's store tests (apps/web/src), and the RLS tests (supabase/tests).
// Storybook's vitest addon is installed but not configured, so this config only covers these.
export default defineConfig({
  resolve: {
    alias: {
      // The web app's own "@/..." imports. Packages do not use this alias.
      '@': path.resolve(__dirname, './apps/web/src'),
    },
  },
  test: {
    include: [
      'packages/*/test/**/*.test.ts',
      'packages/*/src/**/*.test.ts',
      'apps/web/src/**/*.test.ts',
      'supabase/tests/**/*.test.ts',
    ],
    testTimeout: 30_000,
  },
})
