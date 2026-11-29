import { colors, fontFamily } from '@pantry/tokens'

// The colors and font come from packages/tokens, so the web app and the phone app
// use the same values. Change a color there, not here.

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: { ...colors.primary },
        category: { ...colors.category },
        freshness: { ...colors.freshness },
        location: { ...colors.location },
      },
      fontFamily: {
        sans: [...fontFamily.sans],
      },
      screens: {
        // Devices with a mouse or trackpad (not touch-first), for hover-only affordances like drag grips
        'can-hover': { raw: '(hover: hover) and (pointer: fine)' },
      },
    },
  },
  plugins: [],
}
