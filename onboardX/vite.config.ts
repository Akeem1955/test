import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: [
      '55c762394bf8.ngrok-free.app', // 👈 your ngrok host here
    ],
  },
})
