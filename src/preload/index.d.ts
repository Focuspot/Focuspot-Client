/** 진행 중 집중 세션 (앱이 갑자기 꺼져도 다음 실행 때 기록하기 위해 저장) */
export interface ActiveSession {
  accumulatedMs: number // 일시정지 전까지 쌓인 시간
  startedAt: number | null // 실행 중이면 마지막으로 시작한 시각
  lastSeenAt: number // 마지막으로 앱이 살아 있던 시각 (5초마다 갱신)
}

/** AI 친구 답 (실패 이유: 모델 파일 없음 / 다른 질문 처리 중 / 그 밖의 오류) */
export type AiResult =
  { ok: true; answer: string } | { ok: false; reason: 'no-model' | 'busy' | 'error' }

/** preload 가 화면에 열어주는 기능 (src/preload/index.ts 와 같아야 함) */
export interface FocusPotAPI {
  enterOverlay(): void
  exitOverlay(): void
  quit(): void
  saveSession(session: ActiveSession | null): void
  takeSession(): Promise<ActiveSession | null>
  askAi(question: string, onPartial: (text: string) => void): Promise<AiResult>
  warmAi(): void
  onSystemPause(callback: () => void): () => void
}

declare global {
  interface Window {
    focuspot: FocusPotAPI
  }
}
