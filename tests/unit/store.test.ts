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
  useAppStore.setState(
    {
      ...initial,
      dailySeconds: {},
      recoveredSeconds: null,
      badges: {},
      newBadges: [],
      sessions: []
    },
    true
  )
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
      [
        'badges',
        'character',
        'customImage',
        'dailySeconds',
        'nickname',
        'recapSeen',
        'sessions',
        'theme'
      ].sort()
    )
  })
})

describe('배지 지급', () => {
  it('조건을 채우면 새 배지를 받고, 결과 화면 알림은 이번 세션 것만', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 16, 12) })
    useAppStore.getState().finishSession(30 * 60)
    let s = useAppStore.getState()
    expect(s.newBadges).toEqual(['firstFocus', 'session25'])
    expect(s.badges).toEqual({ firstFocus: '2026-12-16', session25: '2026-12-16' })
    expect(s.celebrating).toBe(true)
    s.dismissCelebration()
    expect(useAppStore.getState().celebrating).toBe(false)

    // 이미 받은 배지는 다시 주지 않는다
    useAppStore.getState().finishSession(30 * 60)
    s = useAppStore.getState()
    expect(s.newBadges).toEqual([])
    expect(s.celebrating).toBe(false)
    expect(Object.keys(s.badges)).toEqual(['firstFocus', 'session25'])
  })

  it('하루 총합·누적·연속 일수는 기존 기록까지 포함해 판정한다', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 16, 12) })
    useAppStore.setState({
      dailySeconds: { '2026-12-14': 4 * 3600, '2026-12-15': 3 * 3600, '2026-12-16': 2.5 * 3600 }
    })
    useAppStore.getState().finishSession(30 * 60)
    expect(useAppStore.getState().newBadges).toEqual([
      'firstFocus',
      'session25',
      'day3h',
      'streak3',
      'total10h'
    ])
  })

  it('복구한 세션도 배지를 주지만 결과 화면 알림은 남기지 않는다', () => {
    const lastSeen = Date.now()
    useAppStore.getState().recoverSession({
      accumulatedMs: 0,
      startedAt: lastSeen - 26 * 60_000,
      lastSeenAt: lastSeen
    })
    const s = useAppStore.getState()
    expect(Object.keys(s.badges)).toEqual(['firstFocus', 'session25'])
    expect(s.newBadges).toEqual([])
  })
})

describe('집중 기록 (돌아보기용)', () => {
  it('끝낸 집중마다 구간·끝 시각·집중 초를 초 단위로 남긴다', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 16, 22, 0, 0) })
    const t = Date.now()
    useAppStore.getState().finishSession(1500, [
      [t - 2_000_000, t - 1_200_000],
      [t - 700_000, t]
    ])
    expect(useAppStore.getState().sessions).toEqual([
      {
        runs: [
          [(t - 2_000_000) / 1000, (t - 1_200_000) / 1000],
          [(t - 700_000) / 1000, t / 1000]
        ],
        end: t / 1000,
        focus: 1500
      }
    ])
  })

  it('복구한 세션도 마지막으로 켜져 있던 시각에 끝난 한 구간으로 남긴다', () => {
    const lastSeen = new Date(2026, 10, 28, 23, 0, 0).getTime()
    useAppStore
      .getState()
      .recoverSession({ accumulatedMs: 0, startedAt: lastSeen - 40_000, lastSeenAt: lastSeen })
    expect(useAppStore.getState().sessions).toEqual([
      { runs: [[(lastSeen - 40_000) / 1000, lastSeen / 1000]], end: lastSeen / 1000, focus: 40 }
    ])
  })
})
