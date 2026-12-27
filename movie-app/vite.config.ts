import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// /api/ott goes to ott-server (cd ott-server && npm start) in dev and preview.
// In production, route /api/ott to it in nginx, or set VITE_OTT_API to its URL.
const ottProxy = { '/api/ott': 'http://localhost:3100' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: ottProxy },
  preview: { proxy: ottProxy },
})
