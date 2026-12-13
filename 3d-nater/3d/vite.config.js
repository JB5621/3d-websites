import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // three.js is split into its own lazily-loaded chunk (~195 kB gzip)
  build: { chunkSizeWarningLimit: 800 },
})
