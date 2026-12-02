import { expect, test } from '@playwright/test'
import { launchApp, removeUserData, type Launched } from './app'

let ctx: Launched

test.beforeAll(async () => {
  ctx = await launchApp()
  await ctx.page.getByText('혼자 집중하기').click()
})
test.afterAll(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

const PNG_1x1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)

async function upload(name: string, buffer: Buffer): Promise<void> {
  await ctx.page
    .locator('input[type=file]')
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer })
}

test('지원하지 않는 형식은 거부하고 안내한다', async () => {
  await upload('old.bmp', Buffer.from('BM......'))
  await expect(ctx.page.getByRole('alert')).toHaveText('PNG, JPG, GIF, WebP 파일만 올릴 수 있어요.')
})

test('이름만 바꾼 파일은 거부한다', async () => {
  await upload('fake.png', Buffer.from('hello, not an image'))
  await expect(ctx.page.getByRole('alert')).toContainText('확장자와 달라요')
})

test('너무 큰 GIF 는 거부하고 WebP 를 권한다', async () => {
  const big = Buffer.alloc(2 * 1024 * 1024 + 10)
  big.write('GIF89a')
  await upload('big.gif', big)
  await expect(ctx.page.getByRole('alert')).toContainText('2MB 이하만')
  await expect(ctx.page.getByRole('alert')).toContainText('WebP로 바꾸면')
})

test('올바른 PNG 는 받아서 WebP 미리보기로 보여준다', async () => {
  await upload('me.png', PNG_1x1)
  await expect(ctx.page.getByRole('alert')).toHaveCount(0)
  const preview = ctx.page.getByAltText('미리보기')
  await expect(preview).toBeVisible()
  await expect(preview).toHaveAttribute('src', /^data:image\/webp/)
  await expect(ctx.page.getByText('me.png')).toBeVisible()
})
