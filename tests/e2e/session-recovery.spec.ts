import { expect, test } from '@playwright/test'
import { existsSync } from 'fs'
import { join } from 'path'
import { launchApp, removeUserData, startFocus, type Launched } from './app'

let ctx: Launched

test.afterEach(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

test('집중 중 강제 종료돼도 다음 실행 때 기록된다', async () => {
  ctx = await launchApp()
  await startFocus(ctx.page)
  await ctx.page.waitForTimeout(7_000) // 5초마다 저장
  expect(existsSync(join(ctx.userData, 'active-session.json'))).toBe(true)

  ctx.app.process().kill('SIGKILL') // 강제 종료
  await new Promise((r) => setTimeout(r, 1_000))

  ctx = await launchApp(ctx.userData)
  await expect(ctx.page.getByRole('status')).toContainText('앱이 꺼지기 전 집중한')
  await expect(ctx.page.getByRole('status')).toContainText('초를 기록해 뒀어요')
  expect(existsSync(join(ctx.userData, 'active-session.json'))).toBe(false)

  // 알림 닫기
  await ctx.page.getByLabel('알림 닫기').click()
  await expect(ctx.page.getByRole('status')).toBeHidden()
})

test('집중을 정상적으로 끝내면 다시 켜도 중복 기록되지 않는다', async () => {
  ctx = await launchApp()
  await startFocus(ctx.page)
  await ctx.page.waitForTimeout(2_000)
  await ctx.page.getByTitle('집중 끝내기').click()
  await expect(ctx.page.getByText('오늘의 집중 결과')).toBeVisible()
  expect(existsSync(join(ctx.userData, 'active-session.json'))).toBe(false)
  await ctx.app.close()

  ctx = await launchApp(ctx.userData)
  await expect(ctx.page.getByRole('status')).toHaveCount(0)
})
