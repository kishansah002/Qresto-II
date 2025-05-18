import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4173', // Make sure you define this environment variable
        changeOrigin: true, // Optional, ensures the origin is correct
        rewrite: (path) => path.replace(/^\/api/, '') // Optional, depending on your backend API setup
      }
    }
  }
})
