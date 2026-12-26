import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  powerMonitor,
  screen,
  session,
  type IpcMainEvent
} from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { readFileSync, rmSync, writeFileSync } from 'fs'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { isSafeExternalUrl, matchesAppUrl } from './guards'
import { sanitizeSession } from './session'
import { defaultPositionIn, isPositionVisible, type Point } from './windowPosition'
import { askAi, forgetChat, shutdownAi, warmAi } from './ai'
import { sanitizeQuestion } from './ai/text'

// ── 앱 화면 외 접근 차단 ──────────────────────────────────
// 앱 창에는 focusPot 화면만 열리도록 한다. (링크·HTML 파일을 끌어다 놓거나,
// 화면 코드가 다른 주소로 이동하려 해도 막음)

/** focusPot 자체 화면 주소인지 확인 */
function isAppUrl(url: string): boolean {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  return matchesAppUrl(url, {
    devUrl: is.dev && devUrl ? devUrl : undefined,
    appPage: pathToFileURL(join(__dirname, '../renderer/index.html')).href
  })
}

/** 외부 링크는 https 만 기본 브라우저로 연다 (file://, 다른 앱 실행 주소 등은 차단) */
function openExternalSafely(url: string): void {
  if (isSafeExternalUrl(url)) shell.openExternal(url)
}

/** IPC 메시지가 focusPot 화면에서 온 것인지 확인 */
function fromApp(event: IpcMainEvent): boolean {
  return isAppUrl(event.senderFrame?.url ?? '')
}

app.on('web-contents-created', (_, contents) => {
  // 다른 페이지로 이동 차단 (해시 라우팅 #/... 은 이동이 아니므로 영향 없음)
  contents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) event.preventDefault()
  })
  contents.on('will-redirect', (event, url) => {
    if (!isAppUrl(url)) event.preventDefault()
  })
  // 새 창은 열지 않고, https 링크만 기본 브라우저로
  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafely(url)
    return { action: 'deny' }
  })
  // <webview> 로 다른 페이지를 끼워 넣는 것 차단
  contents.on('will-attach-webview', (event) => event.preventDefault())
})

// ── 진행 중 집중 세션 저장 (강제 종료 대비) ─────────────────
// localStorage 는 디스크 기록이 몇 초씩 늦어 강제 종료 시 최근 값이 사라지므로 파일에 바로 쓴다.
const sessionPath = (): string => join(app.getPath('userData'), 'active-session.json')
function registerSessionHandlers(): void {
  ipcMain.on('session:save', (event, value: unknown) => {
    event.returnValue = true // sendSync 이므로 항상 응답
    if (!fromApp(event)) return
    try {
      if (value === null) rmSync(sessionPath(), { force: true })
      else {
        const session = sanitizeSession(value)
        if (session) writeFileSync(sessionPath(), JSON.stringify(session))
      }
    } catch {
      // 저장 실패는 무시 (다음 저장 때 다시 시도)
    }
  })
  ipcMain.handle('session:take', (event) => {
    if (!isAppUrl(event.senderFrame?.url ?? '')) return null
    try {
      const session = sanitizeSession(JSON.parse(readFileSync(sessionPath(), 'utf-8')))
      rmSync(sessionPath(), { force: true })
      return session
    } catch {
      return null
    }
  })
}

// ── AI 친구 ──────────────────────────────────────────
// 말풍선에 "?"로 시작해 쓰면 질문이 여기로 온다. 모델은 별도 프로세스에서 필요할 때만 켜진다 (./ai).
function registerAiHandlers(): void {
  ipcMain.handle('ai:ask', async (event, value: unknown) => {
    if (!isAppUrl(event.senderFrame?.url ?? '')) return { ok: false, reason: 'error' }
    const question = sanitizeQuestion(value)
    if (!question) return { ok: false, reason: 'error' }
    // 답을 만드는 대로 화면에 보낸다
    return askAi(question, (text) => {
      if (!event.sender.isDestroyed()) event.sender.send('ai:partial', text)
    })
  })
  ipcMain.on('ai:warm', (event) => {
    if (isAppUrl(event.senderFrame?.url ?? '')) warmAi()
  })
  app.on('will-quit', shutdownAi)
}

// ── 창 위치 기억 ──────────────────────────────────────────
type WindowMode = 'setup' | 'overlay'

const SIZES: Record<WindowMode, { width: number; height: number }> = {
  setup: { width: 420, height: 680 },
  // 내용(말풍선 최대 140px·두 줄 + 캐릭터 + 닉네임 + 타이머)과 그림자가 겨우 들어가는 크기.
  // 투명한 부분도 아래 앱 클릭을 막으므로 넉넉하게 잡지 않는다
  overlay: { width: 164, height: 212 }
}

const statePath = (): string => join(app.getPath('userData'), 'window-state.json')

function loadPositions(): Partial<Record<WindowMode, Point>> {
  try {
    return JSON.parse(readFileSync(statePath(), 'utf-8'))
  } catch {
    return {}
  }
}

function savePositions(positions: Partial<Record<WindowMode, Point>>): void {
  try {
    writeFileSync(statePath(), JSON.stringify(positions))
  } catch {
    // ignore
  }
}

/** 저장된 위치가 현재 연결된 모니터 안에 있을 때만 사용 */
function isVisible(pos: Point, mode: WindowMode): boolean {
  return isPositionVisible(
    pos,
    SIZES[mode],
    screen.getAllDisplays().map((d) => d.workArea)
  )
}

function defaultPosition(mode: WindowMode): Point {
  return defaultPositionIn(screen.getPrimaryDisplay().workArea, SIZES[mode], mode === 'overlay')
}

/**
 * 오버레이일 때만 항상 위에 띄운다.
 * 'screen-saver' 단계로 올리고 모든 데스크톱 공간·전체화면 앱 위에도 보이게 한다
 * (기본 단계는 맥 전체화면 앱이나 다른 공간으로 넘어가면 따라오지 않음).
 * setVisibleOnAllWorkspaces 는 윈도우에서는 아무 일도 하지 않는다.
 */
function applyOverlayLayer(win: BrowserWindow, overlay: boolean): void {
  if (overlay) {
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  } else {
    win.setVisibleOnAllWorkspaces(false)
    win.setAlwaysOnTop(false)
  }
}

function createWindow(): void {
  const positions = loadPositions()
  let mode: WindowMode = 'setup'
  const positionFor = (m: WindowMode): Point => {
    const saved = positions[m]
    return saved && isVisible(saved, m) ? saved : defaultPosition(m)
  }
  const setupPos = positionFor('setup')

  // Create the browser window.
  const mainWindow = new BrowserWindow({
    ...SIZES.setup,
    ...setupPos,
    // 프로필·결과 같은 큰 창은 다른 앱 위를 계속 덮지 않는다 (항상 위는 오버레이일 때만)
    alwaysOnTop: false,
    transparent: true,
    frame: false,
    resizable: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    icon, // Windows/Linux 창·작업표시줄 아이콘
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  const switchMode = (next: WindowMode): void => {
    if (mode === next) return
    mode = next
    mainWindow.setBounds({ ...SIZES[next], ...positionFor(next) })
    applyOverlayLayer(mainWindow, next === 'overlay')
  }

  // 사용자가 창을 옮기면 모드별로 위치 저장
  let saveTimer: ReturnType<typeof setTimeout> | null = null
  mainWindow.on('moved', () => {
    const [x, y] = mainWindow.getPosition()
    positions[mode] = { x, y }
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => savePositions(positions), 300)
  })

  // 잠자기/화면 잠금 시 타이머 자동 일시정지
  const pauseTimer = (): void => mainWindow.webContents.send('system:pause')
  powerMonitor.on('suspend', pauseTimer)
  powerMonitor.on('lock-screen', pauseTimer)

  // 화면에서 오는 메시지는 이 3개만 받고, focusPot 화면에서 온 것만 처리
  const handlers: Record<string, (event: IpcMainEvent) => void> = {
    'window:overlay': (e) => fromApp(e) && switchMode('overlay'),
    'window:setup': (e) => {
      if (!fromApp(e)) return
      forgetChat() // 집중이 끝나면 AI와 나눈 대화도 잊는다
      switchMode('setup')
    },
    'app:quit': (e) => fromApp(e) && app.quit()
  }
  for (const [channel, handler] of Object.entries(handlers)) ipcMain.on(channel, handler)

  // 창이 닫히면 연결 해제 (macOS에서 창을 다시 열 때 중복 등록 방지)
  mainWindow.on('closed', () => {
    powerMonitor.off('suspend', pauseTimer)
    powerMonitor.off('lock-screen', pauseTimer)
    for (const [channel, handler] of Object.entries(handlers)) ipcMain.off(channel, handler)
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
// ── 중복 실행 막기 ────────────────────────────────────────
// 두 번째로 켠 앱은 바로 닫고, 이미 떠 있는 창을 앞으로 보여 준다.
// (두 개가 뜨면 둘 다 active-session.json 에 진행 상태를 덮어써 기록이 틀어짐)
// 잠금은 사용자 데이터 폴더 기준이라 테스트처럼 폴더를 따로 쓰면 각각 실행된다.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })
}

app.whenReady().then(() => {
  if (!gotLock) return

  // Set app user model id for windows
  electronApp.setAppUserModelId('com.focuspot.app')

  // 카메라·마이크·위치·알림 등 권한 요청은 모두 거절 (방 코드 복사용 클립보드 쓰기만 허용)
  const allowed = new Set(['clipboard-sanitized-write'])
  session.defaultSession.setPermissionRequestHandler((_, permission, callback) =>
    callback(allowed.has(permission))
  )
  session.defaultSession.setPermissionCheckHandler((_, permission) => allowed.has(permission))

  registerSessionHandlers()
  registerAiHandlers()

  // 개발 모드(npm run dev)에서도 Dock에 focusPot 아이콘 표시 (빌드된 앱은 build/icon.icns 사용)
  if (process.platform === 'darwin' && is.dev) app.dock?.setIcon(icon)

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
