import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

export interface Launched {
  app: ElectronApplication
  page: Page
  userData: string
}

/** 새 데이터 폴더(또는 지정한 폴더)로 앱 실행 — 실제 사용자 기록은 건드리지 않음 */
export async function launchApp(
  userData = mkdtempSync(join(tmpdir(), 'focuspot-e2e-')),
  env: Record<string, string> = {}
): Promise<Launched> {
  const app = await electron.launch({
    args: ['.', `--user-data-dir=${userData}`],
    cwd: join(__dirname, '..', '..'),
    env: { ...(process.env as Record<string, string>), ...env }
  })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await page.getByText('혼자 집중하기').waitFor()
  return { app, page, userData }
}

export function removeUserData(dir: string): void {
  rmSync(dir, { recursive: true, force: true })
}

/** 앱 창의 실제 크기 */
export async function windowSize(app: ElectronApplication): Promise<[number, number]> {
  return app.evaluate(({ BrowserWindow }) => {
    const [w, h] = BrowserWindow.getAllWindows()[0].getSize()
    return [w, h] as [number, number]
  })
}

/** 닉네임 입력 → 집중 시작 → 오버레이까지 */
export async function startFocus(page: Page, nickname = '테스트'): Promise<void> {
  await page.getByText('혼자 집중하기').click()
  await page.getByPlaceholder('어떻게 불러드릴까요?').fill(nickname)
  await page.getByRole('button', { name: '집중 시작하기' }).click()
  await page.getByTitle('집중 끝내기').waitFor()
}
