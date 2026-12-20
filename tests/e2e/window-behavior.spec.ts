import { spawn } from 'child_process'
import { join } from 'path'
import { expect, test } from '@playwright/test'
import electron from 'electron'
import { launchApp, removeUserData, startFocus, type Launched } from './app'

let ctx: Launched

test.beforeEach(async () => {
  ctx = await launchApp()
})
test.afterEach(async () => {
  await ctx.app.close().catch(() => {})
  removeUserData(ctx.userData)
})

/** 창의 항상 위·모든 데스크톱 공간 표시 상태 */
async function layer(): Promise<{ onTop: boolean; allSpaces: boolean }> {
  return ctx.app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0]
    return { onTop: win.isAlwaysOnTop(), allSpaces: win.isVisibleOnAllWorkspaces() }
  })
}

test('항상 위는 오버레이일 때만, 오버레이는 모든 공간·전체화면 위에도', async () => {
  const { page } = ctx
  const mac = process.platform === 'darwin' // 모든 공간 표시는 맥에만 있는 기능
  expect(await layer()).toEqual({ onTop: false, allSpaces: false })

  await startFocus(page)
  await expect.poll(layer).toEqual({ onTop: true, allSpaces: mac })

  await page.getByTitle('집중 끝내기').click()
  await expect(page.getByText('오늘의 집중 결과')).toBeVisible()
  await expect.poll(layer).toEqual({ onTop: false, allSpaces: false })
})

test('같은 앱을 한 번 더 켜면 새로 뜨지 않고 바로 닫힌다', async () => {
  // 두 번째 실행: 같은 사용자 데이터 폴더로 Electron 을 직접 띄운다
  const electronPath = electron as unknown as string // Node 에서 불러오면 실행 파일 경로
  const second = spawn(electronPath, ['.', `--user-data-dir=${ctx.userData}`], {
    cwd: join(__dirname, '..', '..'),
    stdio: 'ignore'
  })
  const code = await new Promise<number | null>((resolve, reject) => {
    const timer = setTimeout(() => {
      second.kill()
      reject(new Error('두 번째 실행이 닫히지 않음'))
    }, 15_000)
    second.on('exit', (c) => {
      clearTimeout(timer)
      resolve(c)
    })
  })
  expect(code).toBe(0)

  // 처음 앱은 그대로 창 하나
  const windows = await ctx.app.evaluate(
    ({ BrowserWindow }) => BrowserWindow.getAllWindows().length
  )
  expect(windows).toBe(1)
  await expect(ctx.page.getByText('혼자 집중하기')).toBeVisible()
})
