/** preload 가 화면에 열어주는 기능 (src/preload/index.ts 와 같아야 함) */
export interface FocusPotAPI {
  enterOverlay(): void
  exitOverlay(): void
  quit(): void
  onSystemPause(callback: () => void): () => void
}

declare global {
  interface Window {
    focuspot: FocusPotAPI
  }
}
