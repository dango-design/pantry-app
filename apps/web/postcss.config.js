import { fileURLToPath } from 'url'

export default {
  plugins: {
    // Named by path, because Tailwind otherwise looks for its config in the folder the
    // command runs from. The story tests run from the repo root.
    tailwindcss: { config: fileURLToPath(new URL('./tailwind.config.js', import.meta.url)) },
    autoprefixer: {},
  },
}
