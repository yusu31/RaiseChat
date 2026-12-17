import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// ポートは CLAUDE.md の表で固定。使用中なら別ポートに逃げずに失敗させる（strictPort）
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:8080',
      '/ws': { target: 'ws://localhost:8080', ws: true },
    },
  },
  test: {
    environment: 'jsdom',
  },
})
