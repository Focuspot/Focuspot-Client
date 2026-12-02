import { describe, expect, it } from 'vitest'
import { CHEER_SECONDS, cheerAt } from '../../src/renderer/src/cheers'

describe('cheerAt (자동 응원 말풍선)', () => {
  it('기준점 전에는 응원 없음', () => {
    expect(cheerAt(0)).toBeNull()
    expect(cheerAt(599)).toBeNull()
  })

  it('10분 · 25분 · 1시간에 고정 문구', () => {
    expect(cheerAt(600)).toBe('10분째 집중 중 👍')
    expect(cheerAt(1500)).toBe('25분 달성! 뽀모도로 1회 🍅')
    expect(cheerAt(3600)).toBe('1시간 돌파! 🔥')
  })

  it(`기준점 후 ${CHEER_SECONDS}초 동안만 보이고 사라짐`, () => {
    expect(cheerAt(600 + CHEER_SECONDS - 1)).toBe('10분째 집중 중 👍')
    expect(cheerAt(600 + CHEER_SECONDS)).toBeNull()
  })

  it('1시간 이후 30분마다', () => {
    expect(cheerAt(5400)).toBe('1시간 30분 돌파! 🌱')
    expect(cheerAt(7200)).toBe('2시간 돌파! 🌱')
    expect(cheerAt(9000 + 3)).toBe('2시간 30분 돌파! 🌱')
    expect(cheerAt(5400 + CHEER_SECONDS)).toBeNull()
    expect(cheerAt(6000)).toBeNull()
  })
})
