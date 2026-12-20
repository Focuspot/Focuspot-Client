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

import { findNewBadges, sumSeconds } from '../badges'
import type { ActiveSession } from '../../../preload/index.d'
import type { Run } from '../hooks/useStopwatch'

export type { ActiveSession }

/** 'YYYY-MM' (로컬 시간 기준) */
export function monthKey(date = new Date()): string {
  return todayKey(date).slice(0, 7)
}

/**
 * 집중 한 번의 기록. 저장 공간을 아끼려고 시각은 초 단위(epoch)로 줄여 저장한다.
 * runs: 실제로 집중한 구간들, end: 끝낸 시각, focus: 집중한 초 (dailySeconds 에 더한 값과 같음)
 * 쉰 시간 = end - 첫 구간 시작 - 구간 길이의 합
 */
export interface SessionRecord {
  runs: [number, number][]
  end: number
  focus: number
}

/** 돌아보기를 어디까지 보여 줬는지 (새 달·새해 첫 실행 때 한 번만 띄우기 위해) */
export interface RecapSeen {
  month: string // 'YYYY-MM' — 이 달까지의 월간 돌아보기는 이미 봤음
  year: number // 이 해까지의 연간 돌아보기는 이미 봤음
}

/** 처음 쓰는 사람(또는 이 기능 전 사용자)은 지금 시점 이전 돌아보기를 띄우지 않는다 */
function initialRecapSeen(now = new Date()): RecapSeen {
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return { month: monthKey(prev), year: now.getFullYear() - 1 }
}

function toRecord(seconds: number, runs: Run[], endMs: number): SessionRecord {
  const sec = (ms: number): number => Math.round(ms / 1000)
  return { runs: runs.map(([a, b]) => [sec(a), sec(b)]), end: sec(endMs), focus: seconds }
}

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
  badges: Record<string, string> // 받은 배지 id → 받은 날짜(YYYY-MM-DD)
  newBadges: string[] // 방금 끝난 세션에서 새로 받은 배지 (결과 화면 알림용, 저장 안 함)
  celebrating: boolean // 새 배지 축하 팝업을 띄울 차례인지 (한 번 닫으면 false, 저장 안 함)
  sessions: SessionRecord[] // 집중 한 번 한 번의 기록 (돌아보기용)
  recapSeen: RecapSeen

  setMode: (mode: Mode) => void
  setNickname: (nickname: string) => void
  setCharacter: (character: Character) => void
  setCustomImage: (customImage: string | null) => void
  setRoomCode: (code: string) => void
  /** runs: 집중 구간들 (없으면 지금 끝난 한 구간으로 본다) */
  finishSession: (seconds: number, runs?: Run[]) => void
  setTheme: (theme: Theme) => void
  recoverSession: (session: ActiveSession) => void
  dismissRecovered: () => void
  markRecapSeen: (seen: Partial<RecapSeen>) => void
  dismissCelebration: () => void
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

/**
 * 세션 기록 후의 기록으로 새 배지를 판정해 받은 배지 목록에 더한다.
 * at: 세션이 기록된 시각 (복구한 세션은 마지막으로 앱이 켜져 있던 시각)
 */
function awardBadges(
  badges: Record<string, string>,
  daily: Record<string, number>,
  sessionSeconds: number,
  at = new Date()
): { badges: Record<string, string>; newBadges: string[] } {
  const newBadges = findNewBadges(
    {
      sessionSeconds,
      todaySeconds: daily[todayKey(at)] ?? 0,
      totalSeconds: sumSeconds(daily),
      streak: getStreak(daily)
    },
    badges
  )
  if (newBadges.length === 0) return { badges, newBadges }
  const earnedOn = todayKey()
  const next = { ...badges }
  for (const id of newBadges) next[id] = earnedOn
  return { badges: next, newBadges }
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
      badges: {},
      newBadges: [],
      celebrating: false,
      sessions: [],
      recapSeen: initialRecapSeen(),

      setMode: (mode) => set({ mode }),
      setNickname: (nickname) => set({ nickname }),
      setCharacter: (character) => set({ character }),
      setCustomImage: (customImage) => set({ customImage }),
      setRoomCode: (roomCode) => set({ roomCode }),
      setTheme: (theme) => set({ theme }),
      finishSession: (seconds, runs) =>
        set((state) => {
          const now = Date.now()
          const dailySeconds = addSeconds(state.dailySeconds, seconds)
          const record = toRecord(seconds, runs ?? [[now - seconds * 1000, now]], now)
          const awarded = awardBadges(state.badges, dailySeconds, seconds)
          return {
            totalSeconds: seconds,
            dailySeconds,
            sessions: [...state.sessions, record],
            ...awarded,
            celebrating: awarded.newBadges.length > 0
          }
        }),
      // 지난 실행에서 끝내지 못한 세션을 마지막으로 살아 있던 날짜에 기록
      recoverSession: (session) =>
        set((state) => {
          const seconds = activeSessionSeconds(session)
          if (seconds < 1) return {}
          const at = new Date(session.lastSeenAt)
          const dailySeconds = addSeconds(state.dailySeconds, seconds, at)
          // 복구 때 받은 배지는 결과 화면이 없으므로 알림 없이 모아보기에만 더한다
          const { badges } = awardBadges(state.badges, dailySeconds, seconds, at)
          // 구간을 알 수 없어 마지막으로 살아 있던 시각에 끝난 한 구간으로 남긴다
          const end = session.lastSeenAt
          const record = toRecord(seconds, [[end - seconds * 1000, end]], end)
          return {
            dailySeconds,
            recoveredSeconds: seconds,
            badges,
            sessions: [...state.sessions, record]
          }
        }),
      dismissRecovered: () => set({ recoveredSeconds: null }),
      dismissCelebration: () => set({ celebrating: false }),
      markRecapSeen: (seen) => set((state) => ({ recapSeen: { ...state.recapSeen, ...seen } }))
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => safeStorage),
      // 화면 상태(mode, roomCode, totalSeconds, recoveredSeconds, newBadges, celebrating)는 저장하지 않음
      partialize: (state) => ({
        nickname: state.nickname,
        character: state.character,
        customImage: state.customImage,
        dailySeconds: state.dailySeconds,
        badges: state.badges,
        sessions: state.sessions,
        recapSeen: state.recapSeen,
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
