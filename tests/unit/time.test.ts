import { describe, expect, it } from 'vitest'
import { formatDuration, formatTime } from '../../src/renderer/src/characters'

describe('formatTime (타이머 표시)', () => {
  it('시:분:초 두 자리로 표시', () => {
    expect(formatTime(0)).toBe('00:00:00')
    expect(formatTime(5)).toBe('00:00:05')
    expect(formatTime(5025)).toBe('01:23:45')
    expect(formatTime(36000)).toBe('10:00:00')
  })
})

describe('formatDuration (사람이 읽는 길이)', () => {
  it('1분 미만은 초', () => {
    expect(formatDuration(0)).toBe('0초')
    expect(formatDuration(45)).toBe('45초')
  })
  it('1시간 미만은 분', () => {
    expect(formatDuration(60)).toBe('1분')
    expect(formatDuration(25 * 60 + 59)).toBe('25분')
  })
  it('시간 단위는 0분이면 생략', () => {
    expect(formatDuration(3600)).toBe('1시간')
    expect(formatDuration(7200)).toBe('2시간')
    expect(formatDuration(5025)).toBe('1시간 23분')
  })
})
