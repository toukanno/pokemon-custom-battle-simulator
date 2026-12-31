import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vercel's preview builds show what otherwise only the public address does, such as the ad.
process.env.VITE_PREVIEW = process.env.VERCEL_ENV === 'preview' ? '1' : ''

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
