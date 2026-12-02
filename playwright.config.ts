import { defineConfig } from '@playwright/test'

// 통합 테스트 — 빌드한 앱(out/)을 실제 Electron 으로 띄워 사용자처럼 조작한다
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 1, // 창을 하나씩 띄워 서로 간섭하지 않도록
  reporter: [['list']],
  use: { trace: 'retain-on-failure' }
})
