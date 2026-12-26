import { contextBridge, ipcRenderer } from 'electron'

// 화면(렌더러)에 열어주는 기능은 아래 8개뿐이다.
// ipcRenderer 자체나 process 정보는 노출하지 않고, 채널 이름도 이 파일 안에서만 쓴다.
const api = {
  /** 작은 오버레이 창으로 전환 */
  enterOverlay: (): void => ipcRenderer.send('window:overlay'),
  /** 기본 크기 창으로 복귀 */
  exitOverlay: (): void => ipcRenderer.send('window:setup'),
  /** 앱 종료 */
  quit: (): void => ipcRenderer.send('app:quit'),
  /** 진행 중 집중 세션을 파일로 저장 (null 이면 삭제). 앱이 강제 종료돼도 남도록 동기 저장 */
  saveSession: (session: unknown): void => {
    ipcRenderer.sendSync('session:save', session)
  },
  /** 지난 실행에서 끝내지 못한 세션을 꺼내고 파일은 삭제 */
  takeSession: (): Promise<unknown> => ipcRenderer.invoke('session:take'),
  /** AI 친구에게 질문 (답은 말풍선에 맞게 짧게 다듬어져 옴). onPartial 은 답을 만드는 동안 지금까지의 글을 받음 */
  askAi: async (question: string, onPartial: (text: string) => void): Promise<unknown> => {
    const listener = (_event: unknown, text: string): void => onPartial(text)
    ipcRenderer.on('ai:partial', listener)
    try {
      return await ipcRenderer.invoke('ai:ask', question)
    } finally {
      ipcRenderer.removeListener('ai:partial', listener)
    }
  },
  /** 질문을 쓰기 시작했으니 AI를 미리 켜 두기 */
  warmAi: (): void => ipcRenderer.send('ai:warm'),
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
