import { contextBridge, ipcRenderer } from 'electron'

// 화면(렌더러)에 열어주는 기능은 아래 4개뿐이다.
// ipcRenderer 자체나 process 정보는 노출하지 않고, 채널 이름도 이 파일 안에서만 쓴다.
const api = {
  /** 작은 오버레이 창으로 전환 */
  enterOverlay: (): void => ipcRenderer.send('window:overlay'),
  /** 기본 크기 창으로 복귀 */
  exitOverlay: (): void => ipcRenderer.send('window:setup'),
  /** 앱 종료 */
  quit: (): void => ipcRenderer.send('app:quit'),
  /** 잠자기·화면 잠금 알림 구독. 반환값을 호출하면 구독 해제 */
  onSystemPause: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on('system:pause', listener)
    return () => {
      ipcRenderer.removeListener('system:pause', listener)
    }
  }
}

contextBridge.exposeInMainWorld('focuspot', api)
