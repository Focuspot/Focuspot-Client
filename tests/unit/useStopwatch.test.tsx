// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runsUntil, useStopwatch } from '../../src/renderer/src/hooks/useStopwatch'

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 10, 30, 10, 0, 0) })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('useStopwatch (시작 시각 기준 타이머)', () => {
  it('바로 시작해서 흐른 시간을 센다', () => {
    const { result } = renderHook(() => useStopwatch())
    expect(result.current.isRunning).toBe(true)
    act(() => vi.advanceTimersByTime(65_000))
    expect(result.current.seconds).toBe(65)
  })

  it('일시정지하면 멈추고, 다시 시작하면 이어서 센다', () => {
    const { result } = renderHook(() => useStopwatch())
    act(() => vi.advanceTimersByTime(10_000))
    act(() => result.current.pause())
    expect(result.current.isRunning).toBe(false)
    act(() => vi.advanceTimersByTime(30_000))
    expect(result.current.seconds).toBe(10)
    act(() => result.current.toggle())
    act(() => vi.advanceTimersByTime(5_000))
    expect(result.current.seconds).toBe(15)
  })

  it('타이머 호출이 밀려도 실제 흐른 시간 기준 (창이 가려진 경우)', () => {
    const { result } = renderHook(() => useStopwatch())
    act(() => {
      vi.setSystemTime(new Date(2026, 10, 30, 10, 20, 0)) // 20분이 흘렀지만 타이머는 한 번만 실행
      vi.advanceTimersByTime(250)
    })
    expect(result.current.seconds).toBe(20 * 60)
  })

  it('clock 은 시작·일시정지 때만 바뀐다 (세션 저장용)', () => {
    const { result } = renderHook(() => useStopwatch())
    const first = result.current.clock
    act(() => vi.advanceTimersByTime(3_000))
    expect(result.current.clock).toBe(first)
    act(() => result.current.pause())
    expect(result.current.clock).toMatchObject({ accumulatedMs: 3_000, startedAt: null })
  })

  it('일시정지할 때마다 집중 구간을 남기고, runsUntil 은 진행 중 구간까지 포함', () => {
    const { result } = renderHook(() => useStopwatch())
    const t0 = Date.now()
    act(() => vi.advanceTimersByTime(2_000))
    act(() => result.current.toggle()) // 일시정지
    act(() => vi.advanceTimersByTime(5_000))
    act(() => result.current.toggle()) // 재개
    act(() => vi.advanceTimersByTime(1_000))
    expect(result.current.clock.runs).toEqual([[t0, t0 + 2_000]])
    expect(runsUntil(result.current.clock, t0 + 8_000)).toEqual([
      [t0, t0 + 2_000],
      [t0 + 7_000, t0 + 8_000]
    ])
  })

  it('autoStart=false 면 멈춘 상태로 시작', () => {
    const { result } = renderHook(() => useStopwatch(false))
    act(() => vi.advanceTimersByTime(5_000))
    expect(result.current.isRunning).toBe(false)
    expect(result.current.seconds).toBe(0)
  })
})
