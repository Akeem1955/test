import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: [
      '4af777fcb45d.ngrok-free.app', // 👈 your ngrok host here
    ],
  },
})
