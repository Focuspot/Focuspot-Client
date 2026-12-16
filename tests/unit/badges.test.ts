import { describe, expect, it } from 'vitest'
import { BADGES, findNewBadges, sumSeconds } from '../../src/renderer/src/badges'

const zero = { sessionSeconds: 0, todaySeconds: 0, totalSeconds: 0, streak: 0 }

describe('배지 정의', () => {
  it('id 가 겹치지 않는다 (저장 키)', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
  })
  it('아무 기록이 없으면 받을 배지가 없다', () => {
    expect(findNewBadges(zero, {})).toEqual([])
  })
})

describe('findNewBadges', () => {
  it('경계값에서 받는다', () => {
    expect(findNewBadges({ ...zero, sessionSeconds: 59 }, {})).toEqual([])
    expect(findNewBadges({ ...zero, sessionSeconds: 60 }, {})).toEqual(['firstFocus'])
    expect(findNewBadges({ ...zero, streak: 7 }, {})).toEqual(['streak3', 'streak7'])
  })
  it('이미 받은 배지는 빼고 준다', () => {
    expect(findNewBadges({ ...zero, sessionSeconds: 3600 }, { firstFocus: '2026-12-01' })).toEqual([
      'session25',
      'session60'
    ])
  })
})

describe('sumSeconds', () => {
  it('모든 날짜의 합', () => {
    expect(sumSeconds({ a: 10, b: 20 })).toBe(30)
    expect(sumSeconds({})).toBe(0)
  })
})
