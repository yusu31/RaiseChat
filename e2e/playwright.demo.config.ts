import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// デモ動画の撮影（docs/delivery.md §3）。ふだんの E2E と CI には含めない
export default defineConfig({
  ...base,
  testDir: './demo',
  timeout: 300_000,
  use: { ...base.use, video: 'off', trace: 'off' },
})
