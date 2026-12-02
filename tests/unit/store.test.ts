// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  activeSessionSeconds,
  getStreak,
  todayKey,
  useAppStore
} from '../../src/renderer/src/store/useAppStore'

const initial = useAppStore.getState()

beforeEach(() => {
  localStorage.clear()
  useAppStore.setState({ ...initial, dailySeconds: {}, recoveredSeconds: null }, true)
  vi.useRealTimers()
})

describe('todayKey', () => {
  it('로컬 날짜를 YYYY-MM-DD 로', () => {
    expect(todayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(todayKey(new Date(2026, 11, 31))).toBe('2026-12-31')
  })
})

describe('getStreak (연속 집중 일수)', () => {
  it('기록이 없으면 0', () => {
    expect(getStreak({})).toBe(0)
  })
  it('오늘부터 거꾸로 이어진 날만 센다', () => {
    vi.useFakeTimers({ now: new Date(2026, 10, 30, 12) })
    expect(
      getStreak({ '2026-11-30': 60, '2026-11-29': 60, '2026-11-28': 60, '2026-11-26': 60 })
    ).toBe(3)
  })
  it('오늘 기록이 아직 없으면 어제부터 센다', () => {
    vi.useFakeTimers({ now: new Date(2026, 10, 30, 9) })
    expect(getStreak({ '2026-11-29': 60, '2026-11-28': 60 })).toBe(2)
  })
})

describe('activeSessionSeconds (꺼진 세션의 실제 집중 시간)', () => {
  it('실행 중이었다면 마지막 저장 시각까지만 센다', () => {
    expect(activeSessionSeconds({ accumulatedMs: 0, startedAt: 1_000, lastSeenAt: 11_000 })).toBe(
      10
    )
  })
  it('일시정지 상태였다면 쌓인 시간만', () => {
    expect(
      activeSessionSeconds({ accumulatedMs: 3_500, startedAt: null, lastSeenAt: 99_000 })
    ).toBe(3)
  })
  it('시계가 거꾸로 가도 음수가 되지 않음', () => {
    expect(
      activeSessionSeconds({ accumulatedMs: 2_000, startedAt: 9_000, lastSeenAt: 1_000 })
    ).toBe(2)
  })
})

describe('finishSession / recoverSession (기록)', () => {
  it('집중을 끝내면 오늘 기록에 더한다', () => {
    useAppStore.getState().finishSession(90)
    useAppStore.getState().finishSession(30)
    expect(useAppStore.getState().dailySeconds[todayKey()]).toBe(120)
    expect(useAppStore.getState().totalSeconds).toBe(30)
  })

  it('복구한 세션은 마지막으로 켜져 있던 날짜에 기록하고 알림을 남긴다', () => {
    const lastSeen = new Date(2026, 10, 28, 23, 59, 50).getTime()
    useAppStore
      .getState()
      .recoverSession({ accumulatedMs: 0, startedAt: lastSeen - 40_000, lastSeenAt: lastSeen })
    const s = useAppStore.getState()
    expect(s.dailySeconds['2026-11-28']).toBe(40)
    expect(s.recoveredSeconds).toBe(40)
    s.dismissRecovered()
    expect(useAppStore.getState().recoveredSeconds).toBeNull()
  })

  it('1초 미만 세션은 기록하지 않는다', () => {
    useAppStore
      .getState()
      .recoverSession({ accumulatedMs: 400, startedAt: null, lastSeenAt: Date.now() })
    expect(useAppStore.getState().dailySeconds).toEqual({})
    expect(useAppStore.getState().recoveredSeconds).toBeNull()
  })

  it('화면 상태(복구 알림)는 저장하지 않고 기록·설정만 저장한다', () => {
    useAppStore.getState().setNickname('포커팟')
    useAppStore.getState().finishSession(10)
    const saved = JSON.parse(localStorage.getItem('focuspot')!).state
    expect(Object.keys(saved).sort()).toEqual(
      ['character', 'customImage', 'dailySeconds', 'nickname', 'theme'].sort()
    )
  })
})
