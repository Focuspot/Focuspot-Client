import { test, expect } from '@playwright/test'
import { existsSync, readdirSync, statSync } from 'fs'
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
  // 모델을 내리는 시간을 30초 → 3초로 줄여서 확인
  ctx = await launchApp(undefined, { FOCUSPOT_AI_IDLE_MS: '3000' })
})
test.afterEach(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

/** 지금 떠 있는 AI 프로세스 수 */
async function aiProcessCount(): Promise<number> {
  const metrics = await ctx.app.evaluate(({ app }) => app.getAppMetrics())
  return metrics.filter((m) => m.serviceName === 'focusPot AI' || m.name === 'focusPot AI').length
}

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

test('AI 프로세스는 질문할 때만 뜨고, 한동안 안 쓰면 꺼진다', async () => {
  test.skip(!hasModel, '모델 파일이 없는 PC')
  const { page } = ctx
  await startFocus(page)
  expect(await aiProcessCount()).toBe(0) // 평소에는 없음

  await page.getByText('+ 한마디').click()
  await page.getByPlaceholder('지금 뭐 하고 있나요?').fill('?3*4는')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status', { name: 'AI 답' })).toBeVisible({ timeout: 60_000 })
  expect(await aiProcessCount()).toBe(1)

  await expect.poll(aiProcessCount, { timeout: 15_000 }).toBe(0)

  // 읽은 프롬프트를 저장해 두고, 다시 켜졌을 때 그대로 쓴다 (새로 만들면 수정 시각이 바뀜)
  const dir = join(ctx.userData, 'ai-cache')
  const [file, ...others] = readdirSync(dir)
  expect(file).toMatch(/^chat-\w+\.bin$/)
  expect(others).toEqual([])
  const savedAt = statSync(join(dir, file)).mtimeMs
  await page.locator('button.mb-2').click()
  await page.getByPlaceholder('지금 뭐 하고 있나요?').fill('?3*4는')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status', { name: 'AI 답' })).toHaveText('12', { timeout: 60_000 })
  expect(readdirSync(dir)).toEqual([file])
  expect(statSync(join(dir, file)).mtimeMs).toBe(savedAt)
})

test('앞 대화를 이어서 답하고(모델이 꺼졌다 켜져도), 집중을 끝내면 잊는다', async () => {
  test.skip(!hasModel, '모델 파일이 없는 PC')
  const { page } = ctx
  const answer = page.getByRole('status', { name: 'AI 답' })
  const ask = async (question: string): Promise<string> => {
    await page.locator('button.mb-2').click()
    await page.getByPlaceholder('지금 뭐 하고 있나요?').fill(question)
    await page.keyboard.press('Enter')
    await expect(answer).toBeVisible({ timeout: 60_000 })
    return (await answer.textContent()) ?? ''
  }

  await startFocus(page)
  await ask('?focusPot 배지 어디서 봐?')
  await expect.poll(aiProcessCount, { timeout: 15_000 }).toBe(0) // 모델이 내려간 뒤에도
  expect(await ask('?몇 개나 있어?')).toContain('11')

  await page.getByTitle('집중 끝내기').click()
  await page.getByText('한 번 더 집중하기').click()
  await page.getByTitle('집중 끝내기').waitFor()
  expect(await ask('?몇 개나 있어?')).not.toContain('11')
})

test('?를 치면 AI를 미리 켜고, 질문하지 않으면 다시 꺼진다', async () => {
  test.skip(!hasModel, '모델 파일이 없는 PC')
  const { page } = ctx
  await startFocus(page)
  await page.getByText('+ 한마디').click()
  const input = page.getByPlaceholder('지금 뭐 하고 있나요?')
  await input.fill('집중 중')
  await page.waitForTimeout(500)
  expect(await aiProcessCount()).toBe(0) // 그냥 한마디에는 켜지 않음

  await input.fill('?')
  await expect.poll(aiProcessCount).toBe(1)
  await page.getByRole('button', { name: '취소' }).click()
  await expect.poll(aiProcessCount, { timeout: 30_000 }).toBe(0)
})

test('답을 만드는 대로 말풍선에 보이고, 마지막에 완성된 답이 남는다', async () => {
  test.skip(!hasModel, '모델 파일이 없는 PC')
  const { page } = ctx
  await startFocus(page)
  // 말풍선에 나타난 AI 글을 모두 모은다
  await page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { seen })
    new MutationObserver(() => {
      const el = document.querySelector('[aria-label="AI가 답하는 중"] [data-bubble-text]')
      const text = el?.textContent
      if (text && text !== seen.at(-1)) seen.push(text)
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  await page.getByText('+ 한마디').click()
  await page.getByPlaceholder('지금 뭐 하고 있나요?').fill('?재귀 함수가 뭐야?')
  await page.keyboard.press('Enter')

  const answer = page.getByRole('status', { name: 'AI 답' })
  await expect(answer).toBeVisible({ timeout: 60_000 })
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen)
  expect(seen.length).toBeGreaterThan(2)
  expect(seen[0].length).toBeLessThan(seen.at(-1)!.length)
  await expect(answer.locator('[data-bubble-text]')).toHaveText(seen.at(-1)!)
})
