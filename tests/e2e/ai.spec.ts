import { test, expect } from '@playwright/test'
import { existsSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { launchApp, removeUserData, startFocus, type Launched } from './app'

// 모델 파일이 있는 PC(개발용 ~/focuspot-models)에서만 실제 답을 확인하고,
// 없는 PC(CI 등)에서는 "모델 없음" 안내가 뜨는지만 확인한다.
const hasModel = existsSync(
  join(homedir(), 'focuspot-models', 'kakaocorp.kanana-1.5-2.1b-instruct-2505.Q4_K_M.gguf')
)

let ctx: Launched
test.beforeEach(async () => {
  ctx = await launchApp()
})
test.afterEach(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

test('말풍선에 ?로 시작해 쓰면 AI 답이 말풍선에 뜬다', async () => {
  const { page } = ctx
  await startFocus(page)

  await page.getByText('+ 한마디').click()
  await expect(page.getByText('?로 시작하면 AI에게 질문해요')).toBeVisible()
  await page.getByPlaceholder('지금 뭐 하고 있나요?').fill('?3*4는')
  await page.keyboard.press('Enter')

  const answer = page.getByRole('status', { name: 'AI 답' })
  await expect(answer).toBeVisible({ timeout: 60_000 })
  if (hasModel) await expect(answer).toHaveText('12')
  else await expect(answer).toHaveText('AI 모델이 아직 없어요')

  // 질문은 내 말풍선으로 남지 않는다 → 답을 닫으면 원래대로
  await answer.click()
  await expect(page.getByPlaceholder('지금 뭐 하고 있나요?')).toHaveValue('')
})
