import { create } from 'zustand'
import { persist, StateStorage, createJSONStorage } from 'zustand/middleware'

type Mode = 'solo' | 'multi' | null
type Character = 'cat' | 'hamster' | 'dog' | 'lesserPanda' | 'custom'
export type Theme = 'system' | 'light' | 'dark'

/** 'YYYY-MM-DD' (로컬 시간 기준) */
export function todayKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

import type { ActiveSession } from '../../../preload/index.d'

export type { ActiveSession }

/** 저장된 진행 세션의 실제 집중 시간(초). 앱이 꺼진 뒤의 시간은 세지 않는다 */
export function activeSessionSeconds(s: ActiveSession): number {
  const running = s.startedAt !== null ? Math.max(0, s.lastSeenAt - s.startedAt) : 0
  return Math.floor((s.accumulatedMs + running) / 1000)
}

interface AppState {
  mode: Mode
  nickname: string
  character: Character
  customImage: string | null // base64
  roomCode: string
  totalSeconds: number // 방금 끝난 세션 시간
  dailySeconds: Record<string, number> // 날짜별 누적 집중 시간
  theme: Theme
  recoveredSeconds: number | null // 이번 실행에서 복구해 기록한 시간 (알림용, 저장 안 함)

  setMode: (mode: Mode) => void
  setNickname: (nickname: string) => void
  setCharacter: (character: Character) => void
  setCustomImage: (customImage: string | null) => void
  setRoomCode: (code: string) => void
  finishSession: (seconds: number) => void
  setTheme: (theme: Theme) => void
  recoverSession: (session: ActiveSession) => void
  dismissRecovered: () => void
}

/** dailySeconds 의 해당 날짜에 seconds 를 더한 새 객체 */
function addSeconds(
  daily: Record<string, number>,
  seconds: number,
  at = new Date()
): Record<string, number> {
  const key = todayKey(at)
  return { ...daily, [key]: (daily[key] ?? 0) + seconds }
}

const STORAGE_KEY = 'focuspot'

/**
 * localStorage 용량(약 5MB)을 넘기면 업로드 이미지 없이라도 저장한다.
 * (큰 GIF를 올려도 닉네임/기록은 남도록)
 */
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value)
    } catch {
      try {
        const parsed = JSON.parse(value)
        parsed.state.customImage = null
        if (parsed.state.character === 'custom') parsed.state.character = 'cat'
        localStorage.setItem(name, JSON.stringify(parsed))
      } catch {
        // 저장 실패 시 이번 실행 동안만 유지
      }
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name)
    } catch {
      // ignore
    }
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      mode: null,
      nickname: '',
      character: 'cat',
      customImage: null,
      roomCode: '',
      totalSeconds: 0,
      dailySeconds: {},
      theme: 'system',
      recoveredSeconds: null,

      setMode: (mode) => set({ mode }),
      setNickname: (nickname) => set({ nickname }),
      setCharacter: (character) => set({ character }),
      setCustomImage: (customImage) => set({ customImage }),
      setRoomCode: (roomCode) => set({ roomCode }),
      setTheme: (theme) => set({ theme }),
      finishSession: (seconds) =>
        set((state) => ({
          totalSeconds: seconds,
          dailySeconds: addSeconds(state.dailySeconds, seconds)
        })),
      // 지난 실행에서 끝내지 못한 세션을 마지막으로 살아 있던 날짜에 기록
      recoverSession: (session) =>
        set((state) => {
          const seconds = activeSessionSeconds(session)
          if (seconds < 1) return {}
          return {
            dailySeconds: addSeconds(state.dailySeconds, seconds, new Date(session.lastSeenAt)),
            recoveredSeconds: seconds
          }
        }),
      dismissRecovered: () => set({ recoveredSeconds: null })
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => safeStorage),
      // 화면 상태(mode, roomCode, totalSeconds, recoveredSeconds)는 저장하지 않음
      partialize: (state) => ({
        nickname: state.nickname,
        character: state.character,
        customImage: state.customImage,
        dailySeconds: state.dailySeconds,
        theme: state.theme
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>
        const merged = { ...current, ...p }
        if (merged.character === 'custom' && !merged.customImage) merged.character = 'cat'
        return merged
      }
    }
  )
)

/** 오늘 포함 연속으로 집중한 날 수 */
export function getStreak(dailySeconds: Record<string, number>): number {
  let streak = 0
  const d = new Date()
  // 오늘 기록이 없으면 어제부터 센다
  if (!dailySeconds[todayKey(d)]) d.setDate(d.getDate() - 1)
  while (dailySeconds[todayKey(d)]) {
    streak++
    d.setDate(d.getDate() - 1)
  }
  return streak
}
