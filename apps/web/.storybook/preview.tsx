import type { Preview } from '@storybook/react-vite'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import React from 'react'
import { configurePantryData, PantryAuthProvider } from '@pantry/data'
import { FlyToCartProvider } from '@/components/common/FlyToCartAnimation'
import '@/styles/index.css'

// Stories run without Supabase: the stores live in memory, and pages show
// whatever a story puts in usePantryStore.
const memory = new Map<string, string>()
configurePantryData({
  storage: {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => void memory.set(key, value),
    removeItem: (key) => void memory.delete(key),
  },
  newId: () => crypto.randomUUID(),
})

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: 'centered',
    a11y: { test: 'error' },
    backgrounds: {
      default: 'light',
      values: [
        { name: 'light', value: '#f9fafb' },
        { name: 'white', value: '#ffffff' },
        { name: 'dark', value: '#1f2937' },
      ],
    },
  },
  decorators: [
    (Story, context) => {
      // Allow stories to customize the router via parameters
      const { reactRouter } = context.parameters
      const initialPath = reactRouter?.initialPath || '/'
      const routePath = reactRouter?.routePath || '*'

      return (
        <PantryAuthProvider>
          <FlyToCartProvider>
            <MemoryRouter initialEntries={[initialPath]}>
              <Routes>
                <Route path={routePath} element={<Story />} />
              </Routes>
            </MemoryRouter>
          </FlyToCartProvider>
        </PantryAuthProvider>
      )
    },
  ],
}

export default preview
