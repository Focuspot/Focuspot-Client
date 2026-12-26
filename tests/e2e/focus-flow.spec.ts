import { expect, test } from '@playwright/test'
import { launchApp, removeUserData, startFocus, windowSize, type Launched } from './app'

let ctx: Launched

test.beforeEach(async () => {
  ctx = await launchApp()
})
test.afterEach(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

test('시작 화면: 같이하기는 준비 중이고 방 화면으로 들어갈 수 없다', async () => {
  const { page } = ctx
  const onStartScreen = async (): Promise<boolean> =>
    ['', '#/'].includes(await page.evaluate(() => window.location.hash)) &&
    (await page.getByText('혼자 집중하기').isVisible())

  await expect(page.getByText('준비 중')).toBeVisible()
  const multi = page.getByRole('button', { name: /친구와 같이하기/ })
  await expect(multi).toBeDisabled() // 화면 읽기 도구에도 "사용 불가"로 알려짐
  await multi.click({ force: true }) // 억지로 눌러도
  expect(await onStartScreen()).toBe(true) // 그대로

  await page.evaluate(() => (window.location.hash = '#/room')) // 주소로 직접 가도
  await expect.poll(onStartScreen).toBe(true) // 시작 화면으로
})

test('혼자 집중하기: 프로필 → 오버레이 → 일시정지/재개 → 결과', async () => {
  const { app, page } = ctx
  expect(await windowSize(app)).toEqual([420, 680])

  await startFocus(page, '포커팟')
  await expect.poll(() => windowSize(app)).toEqual([164, 212])
  await expect(page.getByText('포커팟')).toBeVisible()

  // 일시정지: 쉬는 중 말풍선 + zZ + 타이머 멈춤
  await page.getByTitle('일시정지').click()
  await expect(page.getByText('잠깐 쉬는 중 ☕')).toBeVisible()
  await expect(page.getByText('zZ')).toBeVisible()
  const pausedAt = await page.locator('.tabular-nums').textContent()
  await page.waitForTimeout(1500)
  await expect(page.locator('.tabular-nums')).toHaveText(pausedAt!)

  // 재개 → 다시 흐름
  await page.getByTitle('다시 시작').click()
  await expect(page.getByText('zZ')).toBeHidden()
  await page.waitForTimeout(1200)
  await expect(page.locator('.tabular-nums')).not.toHaveText(pausedAt!)

  // 내 말풍선
  await page.getByText('+ 한마디').click()
  await page.getByPlaceholder('지금 뭐 하고 있나요?').fill('알고리즘 공부 중')
  await page.keyboard.press('Enter')
  await expect(page.getByText('알고리즘 공부 중')).toBeVisible()

  // 끝내기 → 결과 화면, 창 크기 복귀, 오늘 기록
  await page.getByTitle('집중 끝내기').click()
  await expect(page.getByText('오늘의 집중 결과')).toBeVisible()
  await expect.poll(() => windowSize(app)).toEqual([420, 680])
  await expect(page.getByText('1일째 🔥')).toBeVisible()
})

test('설정은 다시 켜도 유지된다 (닉네임·캐릭터·테마)', async () => {
  const { page, userData } = ctx
  await page.getByText('혼자 집중하기').click()
  await page.getByPlaceholder('어떻게 불러드릴까요?').fill('기억해줘')
  await page.getByText('강아지').click()
  await ctx.app.close()

  ctx = await launchApp(userData)
  await ctx.page.getByText('혼자 집중하기').click()
  await expect(ctx.page.getByPlaceholder('어떻게 불러드릴까요?')).toHaveValue('기억해줘')
  await expect(ctx.page.locator('button:has-text("강아지")')).toHaveClass(/border-clay/)
})

test('오버레이: 말풍선이 없거나 길어도 캐릭터 위치는 그대로', async () => {
  const { page } = ctx
  await startFocus(page)
  const avatar = page.locator('img').first()
  const top = async (): Promise<number> => (await avatar.boundingBox())!.y

  const base = await top() // 응원 말풍선 / + 한마디

  await page.locator('button.mb-2').click()
  await page
    .getByPlaceholder('지금 뭐 하고 있나요?')
    .fill('가나다라마바사아자차카타파하가나다라마바사아자차카타파하')
  await page.keyboard.press('Enter')
  await expect(page.getByText(/^가나다라/)).toBeVisible()
  expect(await top()).toBe(base) // 두 줄 말풍선

  await page.locator('button.mb-2').click()
  await page.getByPlaceholder('지금 뭐 하고 있나요?').fill('짧게')
  await page.keyboard.press('Enter')
  expect(await top()).toBe(base) // 한 줄 말풍선

  await page.locator('button.mb-2').click()
  await page.getByPlaceholder('지금 뭐 하고 있나요?').fill('')
  await page.keyboard.press('Enter')
  await page.getByTitle('일시정지').click()
  await expect(page.getByText('잠깐 쉬는 중 ☕')).toBeVisible()
  expect(await top()).toBe(base) // 쉬는 중 안내
})

test('긴 말풍선은 2줄로 보이고, 마우스를 올리면 전문이 펼쳐진다', async () => {
  const { app, page } = ctx
  await startFocus(page)
  const full = page.getByTestId('bubble-full')
  const write = async (text: string): Promise<void> => {
    await page.getByPlaceholder('지금 뭐 하고 있나요?').fill(text)
    await page.keyboard.press('Enter')
    await page.mouse.move(80, 190) // 말풍선 밖
  }

  // 짧은 글은 펼치지 않는다
  await page.getByText('+ 한마디').click()
  await write('수학 공부')
  await page.getByText('수학 공부').hover()
  await expect(full).toBeHidden()

  // 긴 글(최대 30자)은 전문이 창 안에 모두 보인다. 창 크기는 그대로
  const long = '오늘은 알고리즘 여섯문제 풀고 영어단어까지 외울거야'
  await page.getByText('수학 공부').click()
  await write(long)
  await expect(full).toBeHidden()
  await page.getByText(long).hover()
  await expect(full).toHaveText(long)
  await expect(full).toBeInViewport({ ratio: 1 })
  expect(await windowSize(app)).toEqual([164, 212])

  // 펼쳐진 글 위로 옮겨도 유지, 벗어나면 접힘
  await full.hover()
  await expect(full).toBeVisible()
  await page.mouse.move(80, 190)
  await expect(full).toBeHidden()
})
