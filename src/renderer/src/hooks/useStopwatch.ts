import { useCallback, useEffect, useState } from 'react'

export interface Clock {
  accumulatedMs: number // 일시정지 전까지 쌓인 시간
  startedAt: number | null // 실행 중이면 마지막으로 시작한 시각
  runs: Run[] // 일시정지로 끝난 집중 구간들 (기록·시간대 통계용)
}

/** 집중 구간 [시작 시각 ms, 끝 시각 ms] */
export type Run = [number, number]

/** 지금까지의 집중 구간 (실행 중이면 지금 시각까지 포함) */
export function runsUntil(clock: Clock, now = Date.now()): Run[] {
  return clock.startedAt !== null ? [...clock.runs, [clock.startedAt, now]] : clock.runs
}

interface Stopwatch {
  seconds: number
  isRunning: boolean
  /** 시작·일시정지 때만 바뀌는 내부 상태 (진행 중 세션 저장용) */
  clock: Clock
  toggle: () => void
  pause: () => void
}

/**
 * 시작 시각을 기준으로 경과 시간을 계산하는 스톱워치.
 * setInterval 로 1씩 더하는 방식과 달리 창이 가려져 타이머가 밀려도 시간이 틀어지지 않는다.
 */
export function useStopwatch(autoStart = true): Stopwatch {
  const [clock, setClock] = useState<Clock>(() => ({
    accumulatedMs: 0,
    startedAt: autoStart ? Date.now() : null,
    runs: []
  }))
  const [now, setNow] = useState(() => Date.now())
  const isRunning = clock.startedAt !== null

  useEffect(() => {
    if (!isRunning) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [isRunning])

  const pause = useCallback(() => {
    const t = Date.now()
    setClock((c) =>
      c.startedAt === null
        ? c
        : {
            accumulatedMs: c.accumulatedMs + (t - c.startedAt),
            startedAt: null,
            runs: [...c.runs, [c.startedAt, t]]
          }
    )
    setNow(t)
  }, [])

  const toggle = useCallback(() => {
    const t = Date.now()
    setClock((c) =>
      c.startedAt === null
        ? { ...c, startedAt: t }
        : {
            accumulatedMs: c.accumulatedMs + (t - c.startedAt),
            startedAt: null,
            runs: [...c.runs, [c.startedAt, t]]
          }
    )
    setNow(t)
  }, [])

  const elapsedMs =
    clock.accumulatedMs + (clock.startedAt !== null ? Math.max(0, now - clock.startedAt) : 0)

  return { seconds: Math.floor(elapsedMs / 1000), isRunning, clock, toggle, pause }
}
