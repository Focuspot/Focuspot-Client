import { describe, expect, it } from 'vitest'
import {
  buildRecap,
  hourLabel,
  hourlySeconds,
  listPeriods,
  pendingRecaps,
  restSecondsOf
} from '../../src/renderer/src/recap'
import type { SessionRecord } from '../../src/renderer/src/store/useAppStore'

/** 로컬 시각 → epoch 초 */
const at = (y: number, m: number, d: number, h: number, min = 0): number =>
  new Date(y, m - 1, d, h, min).getTime() / 1000

describe('hourlySeconds (시간대 판정)', () => {
  it('9:50~11:50 집중은 9시 10분, 10시 60분, 11시 50분으로 나눈다', () => {
    const s: SessionRecord = {
      runs: [[at(2026, 12, 1, 21, 50), at(2026, 12, 1, 23, 50)]],
      end: at(2026, 12, 1, 23, 50),
      focus: 7200
    }
    const hours = hourlySeconds([s])
    expect(hours[21]).toBe(600)
    expect(hours[22]).toBe(3600)
    expect(hours[23]).toBe(3000)
  })
  it('자정을 넘는 구간도 나눈다', () => {
    const hours = hourlySeconds([
      { runs: [[at(2026, 12, 1, 23, 30), at(2026, 12, 2, 0, 30)]], end: 0, focus: 3600 }
    ])
    expect(hours[23]).toBe(1800)
    expect(hours[0]).toBe(1800)
  })
})

describe('hourLabel', () => {
  it('오전·오후·밤·새벽', () => {
    expect(hourLabel(22)).toBe('밤 10시')
    expect(hourLabel(9)).toBe('오전 9시')
    expect(hourLabel(12)).toBe('오후 12시')
    expect(hourLabel(3)).toBe('새벽 3시')
    expect(hourLabel(0)).toBe('밤 12시')
  })
})

describe('restSecondsOf', () => {
  it('처음 시작부터 끝낼 때까지 중 집중하지 않은 시간', () => {
    expect(
      restSecondsOf({
        runs: [
          [100, 200],
          [300, 400]
        ],
        end: 450,
        focus: 200
      })
    ).toBe(150)
  })
})

describe('buildRecap', () => {
  const daily = {
    '2026-11-30': 1000,
    '2026-12-01': 3600,
    '2026-12-02': 7200,
    '2026-12-03': 600,
    '2026-12-10': 1800,
    '2027-01-01': 999
  }
  const sessions: SessionRecord[] = [
    { runs: [[at(2026, 12, 2, 22), at(2026, 12, 2, 23)]], end: at(2026, 12, 2, 23), focus: 3600 },
    {
      runs: [[at(2026, 12, 10, 9), at(2026, 12, 10, 9, 20)]],
      end: at(2026, 12, 10, 9, 30),
      focus: 1200
    },
    { runs: [[at(2026, 11, 30, 8), at(2026, 11, 30, 9)]], end: at(2026, 11, 30, 9), focus: 3600 }
  ]

  it('월간: 합계·가장 많이 한 날·연속·세션 통계·배지', () => {
    const r = buildRecap('2026-12', daily, sessions, {
      firstFocus: '2026-11-30',
      streak3: '2026-12-03'
    })
    expect(r.totalSeconds).toBe(13200)
    expect(r.activeDays).toBe(4)
    expect(r.bestDay).toEqual({ key: '2026-12-02', seconds: 7200 })
    expect(r.longestStreak).toBe(3) // 11-30 은 다른 달이라 끊긴다
    expect(r.bars).toHaveLength(31)
    expect(r.bars[1]).toEqual({ label: '2', seconds: 7200 })
    expect(r.sessionCount).toBe(2)
    expect(r.longestSession).toBe(3600)
    expect(r.restSeconds).toBe(600)
    expect(r.peakHour).toBe(22)
    expect(r.badges.map((b) => b.id)).toEqual(['streak3'])
  })

  it('연간: 월별 막대 12개', () => {
    const r = buildRecap('2026', daily, sessions, {})
    expect(r.totalSeconds).toBe(14200)
    expect(r.bars).toHaveLength(12)
    expect(r.bars[10]).toEqual({ label: '11월', seconds: 1000 })
    expect(r.bars[11].seconds).toBe(13200)
    expect(r.sessionCount).toBe(3)
  })

  it('세션 기록이 없는 기간은 해당 항목을 비운다', () => {
    const r = buildRecap('2026-12', daily, [], {})
    expect(r.longestSession).toBeNull()
    expect(r.restSeconds).toBeNull()
    expect(r.peakHour).toBeNull()
  })
})

describe('listPeriods', () => {
  it('기록 있는 달·해를 최신순으로', () => {
    expect(listPeriods({ '2026-11-01': 5, '2027-01-02': 5, '2026-12-01': 0 })).toEqual({
      months: ['2027-01', '2026-11'],
      years: ['2027', '2026']
    })
  })
})

describe('pendingRecaps (새 달·새해 첫 실행)', () => {
  const daily = { '2026-12-15': 60 }
  it('새해 첫 실행: 지난달 → 지난해 순서', () => {
    expect(pendingRecaps(daily, { month: '2026-11', year: 2025 }, new Date(2027, 0, 1))).toEqual([
      '2026-12',
      '2026'
    ])
  })
  it('이미 봤으면 띄우지 않는다', () => {
    expect(pendingRecaps(daily, { month: '2026-12', year: 2026 }, new Date(2027, 0, 5))).toEqual([])
  })
  it('지난달에 기록이 없으면 띄우지 않는다', () => {
    expect(pendingRecaps(daily, { month: '2026-12', year: 2026 }, new Date(2027, 1, 1))).toEqual([])
  })
})
