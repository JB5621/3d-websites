import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // three.js is ~700 kB minified; it is a single cached vendor dependency.
    chunkSizeWarningLimit: 1100,
  },
})
