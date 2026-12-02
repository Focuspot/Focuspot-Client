import { resolve } from 'path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// 부분(단위) 테스트 설정 — 화면 코드는 파일 맨 위 `// @vitest-environment jsdom` 으로 브라우저 환경 사용
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@renderer': resolve('src/renderer/src') } },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    environment: 'node',
    restoreMocks: true
  }
})
