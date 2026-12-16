import { expect, test } from '@playwright/test'
import { launchApp, removeUserData, startFocus, type Launched } from './app'

let ctx: Launched

test.beforeEach(async () => {
  ctx = await launchApp()
})
test.afterEach(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

/** 오늘부터 거꾸로 n일 날짜 키 (로컬 시간) */
function lastDays(n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - i)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
}

test('배지: 집중을 끝내면 새 배지 알림 → 모아보기, 다시 켜도 유지', async () => {
  const { page, userData } = ctx
  // 지난 기록을 넣어 두고 다시 불러오기: 3일 연속, 오늘 3시간, 누적 10시간 이상
  const [today, d1, d2] = lastDays(3)
  await page.evaluate(
    (daily) =>
      localStorage.setItem(
        'focuspot',
        JSON.stringify({ state: { dailySeconds: daily }, version: 0 })
      ),
    { [today]: 3 * 3600, [d1]: 4 * 3600, [d2]: 4 * 3600 }
  )
  await page.reload()
  await page.getByText('혼자 집중하기').waitFor()

  await startFocus(page)
  await page.getByTitle('집중 끝내기').click()
  await expect(page.getByRole('button', { name: /새 배지 활짝 핀 하루 외 2개/ })).toBeVisible()
  // 새 배지 알림이 들어가도 아래 버튼이 창 안에 보인다
  await expect(page.getByText('종료하기')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: '내 배지 보기' })).toContainText('3/11')

  await page.getByRole('button', { name: /새 배지/ }).click()
  await expect(page.getByText('3 / 11 모았어요')).toBeVisible()
  await expect(page.locator('li[data-earned="true"]')).toHaveCount(3)
  await page.getByRole('button', { name: '뒤로' }).click()
  await expect(page.getByText('오늘의 집중 결과')).toBeVisible()

  // 다시 켜면 시작 화면 배지 버튼에서도 그대로
  await ctx.app.close()
  ctx = await launchApp(userData)
  await ctx.page.getByRole('button', { name: '내 배지' }).click()
  await expect(ctx.page.getByText('3 / 11 모았어요')).toBeVisible()
})
