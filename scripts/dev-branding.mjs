// 개발 모드(npm run dev)에서 macOS Dock에 "Electron" 대신 "focusPot" 이름·아이콘이 보이도록
// node_modules 안의 Electron.app 정보를 바꾼다. (빌드된 앱에는 영향 없음)
// npm install 시 Electron.app 이 원래대로 돌아오므로 predev / postinstall 에서 매번 실행한다.
// Electron 45부터는 npm install 때 실행 파일을 받지 않고 첫 실행 때 받으므로,
// 없으면 여기서 먼저 받은 뒤 이름을 바꾼다.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const APP_NAME = 'focusPot'

if (process.platform !== 'darwin') process.exit(0)

const contents = join('node_modules', 'electron', 'dist', 'Electron.app', 'Contents')
const plist = join(contents, 'Info.plist')
const installer = join('node_modules', 'electron', 'install.js')
if (!existsSync(plist) && existsSync(installer)) {
  console.log('[dev-branding] Electron 실행 파일 다운로드 중...')
  execFileSync(process.execPath, [installer], { stdio: 'inherit' })
}
if (!existsSync(plist)) process.exit(0)

let changed = false
for (const key of ['CFBundleName', 'CFBundleDisplayName']) {
  let current = null
  try {
    current = execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, plist])
      .toString()
      .trim()
  } catch {
    // 키가 없으면 새로 추가
  }
  if (current === APP_NAME) continue
  execFileSync('plutil', ['-replace', key, '-string', APP_NAME, plist])
  changed = true
}

const iconSrc = join('build', 'icon.icns')
const iconDst = join(contents, 'Resources', 'electron.icns')
if (existsSync(iconSrc) && !readFileSync(iconSrc).equals(readFileSync(iconDst))) {
  copyFileSync(iconSrc, iconDst)
  changed = true
}

if (changed) {
  const app = join('node_modules', 'electron', 'dist', 'Electron.app')
  // Info.plist 를 바꾸면 서명이 깨지므로 로컬 ad-hoc 서명으로 다시 서명
  try {
    execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'ignore' })
  } catch {
    console.warn('[dev-branding] 재서명 실패 — 실행이 안 되면 node_modules 를 다시 설치하세요')
  }
  // Finder/Dock 이 바뀐 정보를 다시 읽도록 번들 수정 시각 갱신
  execFileSync('touch', [app])
  console.log(`[dev-branding] 개발용 Electron.app → ${APP_NAME}`)
}
