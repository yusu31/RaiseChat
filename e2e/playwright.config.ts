import { defineConfig, devices } from '@playwright/test'

// 開発用のデータと混ぜないように、専用のデータベースと添付の置き場を使う（docs/e2e-testing.md §4）
const gradlew = process.platform === 'win32' ? '.\\gradlew.bat' : 'sh ./gradlew'

export default defineConfig({
  testDir: './scenarios',
  outputDir: './results/artifacts',
  reporter: [['list'], ['html', { outputFolder: './results/report', open: 'never' }]],
  workers: 1,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: 'http://localhost:5173',
    video: 'on',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `${gradlew} bootRun --no-daemon`,
      cwd: '../backend',
      url: 'http://localhost:8080/api/me',
      // 開発用の DB につないだサーバーを使い回さない
      reuseExistingServer: false,
      timeout: 240_000,
      env: {
        DB_URL: 'jdbc:postgresql://localhost:5432/raisechat_e2e',
        RAISECHAT_STORAGE_DIR: 'data/e2e-uploads',
      },
    },
    {
      command: 'npm run dev',
      cwd: '../frontend',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
    },
  ],
})
