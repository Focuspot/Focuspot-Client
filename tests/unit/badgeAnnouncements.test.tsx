// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ANNOUNCE_MS,
  liveNewBadges,
  useBadgeAnnouncements
} from '../../src/renderer/src/hooks/useBadgeAnnouncements'
import { useAppStore } from '../../src/renderer/src/store/useAppStore'

const now = new Date(2026, 11, 20, 12)

beforeEach(() => {
  vi.useFakeTimers({ now })
  useAppStore.setState({ dailySeconds: {}, badges: {} })
})
afterEach(() => vi.useRealTimers())

describe('liveNewBadges (진행 중 집중까지 더해 판정)', () => {
  it('이번 집중 시간이 조건을 넘는 순간', () => {
    expect(liveNewBadges({}, {}, 59, now)).toEqual([])
    expect(liveNewBadges({}, {}, 60, now)).toEqual(['firstFocus'])
    expect(liveNewBadges({}, { firstFocus: 'x' }, 25 * 60, now)).toEqual(['session25'])
  })
  it('오늘 기록이 없어도 지금 집중 중이면 연속 일수에 오늘을 센다', () => {
    const daily = { '2026-12-18': 60, '2026-12-19': 60 }
    expect(liveNewBadges(daily, {}, 0, now)).toEqual([])
    expect(liveNewBadges(daily, {}, 1, now)).toEqual(['streak3'])
  })
  it('하루 총합·누적은 이전 기록 + 이번 집중', () => {
    expect(liveNewBadges({ '2026-12-20': 3 * 3600 - 10 }, { firstFocus: 'x' }, 10, now)).toEqual([
      'day3h'
    ])
  })
})

describe('useBadgeAnnouncements (오버레이 말풍선)', () => {
  it('조건을 채운 배지를 하나씩 5초간 보여 주고, 같은 배지는 다시 알리지 않는다', () => {
    useAppStore.setState({ dailySeconds: { '2026-12-18': 60, '2026-12-19': 60 } })
    const { result, rerender } = renderHook(({ s }) => useBadgeAnnouncements(s), {
      initialProps: { s: 0 }
    })
    expect(result.current).toBeNull()

    rerender({ s: 60 }) // 첫 씨앗 + 작심삼일을 한꺼번에
    expect(result.current?.id).toBe('firstFocus')
    act(() => vi.advanceTimersByTime(ANNOUNCE_MS))
    expect(result.current?.id).toBe('streak3')
    act(() => vi.advanceTimersByTime(ANNOUNCE_MS))
    expect(result.current).toBeNull()

    rerender({ s: 61 })
    expect(result.current).toBeNull()
  })

  it('이미 받은 배지는 알리지 않는다', () => {
    useAppStore.setState({ badges: { firstFocus: '2026-12-01' } })
    const { result, rerender } = renderHook(({ s }) => useBadgeAnnouncements(s), {
      initialProps: { s: 0 }
    })
    rerender({ s: 120 })
    expect(result.current).toBeNull()
  })
})
