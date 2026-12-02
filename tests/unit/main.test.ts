import { describe, expect, it } from 'vitest'
import { isSafeExternalUrl, matchesAppUrl } from '../../src/main/guards'
import { DAY_MS, sanitizeSession } from '../../src/main/session'
import { defaultPositionIn, isPositionVisible } from '../../src/main/windowPosition'

const appPage =
  'file:///Applications/focusPot.app/Contents/Resources/app.asar/out/renderer/index.html'

describe('matchesAppUrl (앱 화면만 허용)', () => {
  it('배포 앱: 앱 화면과 그 안의 해시 이동만 허용', () => {
    expect(matchesAppUrl(appPage, { appPage })).toBe(true)
    expect(matchesAppUrl(`${appPage}#/overlay`, { appPage })).toBe(true)
    expect(matchesAppUrl('file:///etc/hosts', { appPage })).toBe(false)
    expect(matchesAppUrl(`${appPage}.evil.html`, { appPage })).toBe(false)
    expect(matchesAppUrl('https://example.com', { appPage })).toBe(false)
  })
  it('개발 모드: 개발 서버와 같은 주소만 허용', () => {
    const devUrl = 'http://localhost:5173'
    expect(matchesAppUrl('http://localhost:5173/#/profile', { devUrl, appPage })).toBe(true)
    expect(matchesAppUrl('http://localhost:9999/', { devUrl, appPage })).toBe(false)
    expect(matchesAppUrl('https://localhost:5173/', { devUrl, appPage })).toBe(false)
  })
  it('잘못된 주소는 거부', () => {
    expect(matchesAppUrl('not a url', { devUrl: 'http://localhost:5173', appPage })).toBe(false)
  })
})

describe('isSafeExternalUrl (외부 링크는 https 만)', () => {
  it.each([
    ['https://github.com', true],
    ['http://example.com', false],
    ['file:///etc/hosts', false],
    ['smb://server/share', false],
    ['javascript:alert(1)', false],
    ['garbage', false]
  ])('%s → %s', (url, ok) => {
    expect(isSafeExternalUrl(url)).toBe(ok)
  })
})

describe('sanitizeSession (세션 저장값 검사)', () => {
  const now = 1_796_000_000_000
  it('올바른 값은 필요한 필드만 남긴다', () => {
    expect(
      sanitizeSession({ accumulatedMs: 1000, startedAt: now, lastSeenAt: now + 5000, extra: 'x' })
    ).toEqual({ accumulatedMs: 1000, startedAt: now, lastSeenAt: now + 5000 })
  })
  it('일시정지 상태(startedAt=null) 허용', () => {
    expect(sanitizeSession({ accumulatedMs: 0, startedAt: null, lastSeenAt: now })).not.toBeNull()
  })
  it.each([
    ['null', null],
    ['문자열', 'session'],
    ['음수 시간', { accumulatedMs: -1, startedAt: null, lastSeenAt: now }],
    ['24시간 초과', { accumulatedMs: DAY_MS + 1, startedAt: null, lastSeenAt: now }],
    ['숫자 아님', { accumulatedMs: '10', startedAt: null, lastSeenAt: now }],
    ['NaN', { accumulatedMs: NaN, startedAt: null, lastSeenAt: now }],
    ['lastSeenAt 없음', { accumulatedMs: 0, startedAt: null }],
    ['startedAt 0', { accumulatedMs: 0, startedAt: 0, lastSeenAt: now }]
  ])('%s → 거부', (_, value) => {
    expect(sanitizeSession(value)).toBeNull()
  })
})

describe('창 위치', () => {
  const screen = { x: 0, y: 0, width: 1440, height: 900 }
  it('창 가운데가 모니터 안에 있어야 보이는 위치', () => {
    expect(isPositionVisible({ x: 100, y: 100 }, { width: 180, height: 240 }, [screen])).toBe(true)
    expect(isPositionVisible({ x: 2000, y: 100 }, { width: 180, height: 240 }, [screen])).toBe(
      false
    )
    const external = { x: 1440, y: 0, width: 1920, height: 1080 }
    expect(
      isPositionVisible({ x: 2000, y: 100 }, { width: 180, height: 240 }, [screen, external])
    ).toBe(true)
  })
  it('기본 위치: 오버레이는 오른쪽 위, 기본 창은 가운데', () => {
    expect(defaultPositionIn(screen, { width: 180, height: 240 }, true)).toEqual({ x: 1236, y: 24 })
    expect(defaultPositionIn(screen, { width: 420, height: 680 }, false)).toEqual({
      x: 510,
      y: 110
    })
  })
})
