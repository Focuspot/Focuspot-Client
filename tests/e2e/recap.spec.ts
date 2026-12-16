import { expect, test } from '@playwright/test'
import { launchApp, removeUserData, type Launched } from './app'

let ctx: Launched

test.beforeEach(async () => {
  ctx = await launchApp()
})
test.afterEach(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

const pad = (n: number): string => String(n).padStart(2, '0')
const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

test('돌아보기: 새 달 첫 실행에 지난달·지난해를 띄우고, 보관함에서 다시 본다', async () => {
  const { page, userData } = ctx
  const now = new Date()
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10, 22)
  const prevYear = now.getFullYear() - 1
  const sec = (d: Date): number => Math.round(d.getTime() / 1000)

  await page.evaluate(
    (state) => localStorage.setItem('focuspot', JSON.stringify({ state, version: 0 })),
    {
      dailySeconds: {
        [dayKey(prevMonth)]: 3600,
        [`${prevYear}-06-01`]: 1800,
        [dayKey(now)]: 600
      },
      sessions: [
        {
          runs: [[sec(prevMonth), sec(prevMonth) + 3600]],
          end: sec(prevMonth) + 3600,
          focus: 3600
        }
      ],
      // 아직 지난달·지난해 돌아보기를 보지 않은 상태
      recapSeen: { month: '2000-01', year: 2000 }
    }
  )
  await page.reload()

  // 월간 → 연간 순서로 뜬다
  await expect(page.getByText(`${prevMonth.getMonth() + 1}월 돌아보기`)).toBeVisible()
  await expect(page.getByText('1시간').first()).toBeVisible()
  await expect(page.getByText('밤 10시형')).toBeVisible()
  await page.getByRole('button', { name: `${prevYear}년 한 해 돌아보기 →` }).click()
  await expect(page.getByText(`${prevYear}년 돌아보기`)).toBeVisible()
  await page.getByRole('button', { name: '확인' }).click()
  await expect(page.getByText('혼자 집중하기')).toBeVisible()

  // 다시 켜도 또 뜨지 않는다
  await ctx.app.close()
  ctx = await launchApp(userData)
  await expect(ctx.page.getByText('혼자 집중하기')).toBeVisible()
  await ctx.page.waitForTimeout(500)
  expect(['', '#/']).toContain(await ctx.page.evaluate(() => window.location.hash))

  // 보관함에서 언제든 다시
  await ctx.page.getByRole('button', { name: '돌아보기' }).click()
  await expect(ctx.page.getByText('진행 중').first()).toBeVisible()
  await ctx.page.getByRole('button', { name: new RegExp(`^${prevYear}년 \\d+(분|시간)`) }).click() // 연간 줄 ('2025년 30분')
  await expect(ctx.page.getByText(`${prevYear}년 돌아보기`)).toBeVisible()
  await ctx.page.getByRole('button', { name: '뒤로' }).click()
  await expect(ctx.page.getByText('달마다, 해마다 모아 뒀어요')).toBeVisible()
})
