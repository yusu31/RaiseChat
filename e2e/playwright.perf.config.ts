import { defineConfig } from '@playwright/test'
import base from './playwright.config'

// 速さの測定（docs/performance-testing.md）。ふだんの E2E と CI には含めない。
// 画面は開発用サーバーではなく本番ビルドを配る（ポートは同じ 5173。/ws の Origin の確認を通すため）
const [backend] = base.webServer as Exclude<typeof base.webServer, undefined | { command: string }>

export default defineConfig({
  ...base,
  testDir: './perf',
  timeout: 600_000,
  use: { ...base.use, video: 'off', trace: 'off' },
  webServer: [
    backend,
    {
      command: 'npm run build && npm run preview -- --port 5173 --strictPort',
      cwd: '../frontend',
      url: 'http://localhost:5173',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
