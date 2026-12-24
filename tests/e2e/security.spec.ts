import { expect, test } from '@playwright/test'
import { launchApp, removeUserData, type Launched } from './app'

let ctx: Launched

test.beforeAll(async () => {
  ctx = await launchApp()
})
test.afterAll(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

test('화면에는 정해진 기능 8개만 열려 있다', async () => {
  const exposed = await ctx.page.evaluate(() => ({
    focuspot: Object.keys(window.focuspot).sort(),
    // @ts-expect-error 노출되지 않아야 하는 값
    electron: typeof window.electron,
    process: typeof (globalThis as { process?: unknown }).process,
    require: typeof (globalThis as { require?: unknown }).require
  }))
  expect(exposed).toEqual({
    focuspot: [
      'askAi',
      'enterOverlay',
      'exitOverlay',
      'onSystemPause',
      'quit',
      'saveSession',
      'takeSession',
      'warmAi'
    ],
    electron: 'undefined',
    process: 'undefined',
    require: 'undefined'
  })
})

test('앱 화면 밖으로 이동할 수 없다', async () => {
  const before = ctx.page.url()
  await ctx.page.evaluate(() => (window.location.href = 'https://example.com')).catch(() => {})
  await ctx.page.waitForTimeout(800)
  expect(ctx.page.url()).toBe(before)
  await ctx.page.evaluate(() => (window.location.href = 'file:///etc/hosts')).catch(() => {})
  await ctx.page.waitForTimeout(800)
  expect(ctx.page.url()).toBe(before)
})

test('새 창은 열리지 않는다', async () => {
  const opened = await ctx.page.evaluate(() => [
    window.open('file:///etc/hosts'),
    window.open('smb://example/share')
  ])
  expect(opened).toEqual([null, null])
  expect(ctx.app.windows()).toHaveLength(1)
})

test('카메라·위치·알림 권한은 거절, 클립보드 쓰기만 허용', async () => {
  const states = await ctx.page.evaluate(async () => {
    const q = (name: string): Promise<string> =>
      navigator.permissions.query({ name: name as PermissionName }).then((p) => p.state)
    return {
      camera: await q('camera'),
      geolocation: await q('geolocation'),
      notifications: await q('notifications'),
      clipboard: await q('clipboard-write')
    }
  })
  expect(states).toEqual({
    camera: 'denied',
    geolocation: 'denied',
    notifications: 'denied',
    clipboard: 'granted'
  })
})

test('sandbox 가 켜져 있다', async () => {
  const sandboxed = await ctx.app.evaluate(({ BrowserWindow }) => {
    // getLastWebPreferences 는 실제로 있지만 Electron 타입 정의에 빠져 있어 형식을 직접 지정
    const contents = BrowserWindow.getAllWindows()[0].webContents as unknown as {
      getLastWebPreferences(): { sandbox?: boolean } | null
    }
    return contents.getLastWebPreferences()?.sandbox
  })
  expect(sandboxed).toBe(true)
})
