import { useEffect, useRef, useState } from 'react'
import { findNewBadges, getBadge, sumSeconds, type Badge } from '../badges'
import { getStreak, todayKey, useAppStore } from '../store/useAppStore'

/** 말풍선으로 알려 주는 시간 */
export const ANNOUNCE_MS = 5000

/** 진행 중인 집중까지 더했을 때 새로 조건을 채운 배지 (아직 받지 않은 것만) */
export function liveNewBadges(
  dailySeconds: Record<string, number>,
  earned: Record<string, string>,
  seconds: number,
  now = new Date()
): string[] {
  const key = todayKey(now)
  const daily = { ...dailySeconds, [key]: (dailySeconds[key] ?? 0) + seconds }
  return findNewBadges(
    {
      sessionSeconds: seconds,
      todaySeconds: daily[key],
      totalSeconds: sumSeconds(daily),
      streak: seconds > 0 ? getStreak(daily) : 0
    },
    earned
  )
}

/**
 * 집중 중에 배지 조건을 채우는 순간을 알려 준다 (오버레이 말풍선용).
 * 실제로 배지를 주는 건 집중을 끝낼 때(finishSession)이고, 여기서는 알림만 한다.
 * 한 번에 여러 개를 채우면 하나씩 ANNOUNCE_MS 동안 보여 준다.
 */
export function useBadgeAnnouncements(seconds: number): Badge | null {
  const dailySeconds = useAppStore((state) => state.dailySeconds)
  const earned = useAppStore((state) => state.badges)
  const announced = useRef<Record<string, string>>({})
  const [queue, setQueue] = useState<Badge[]>([])

  useEffect(() => {
    const ids = liveNewBadges(dailySeconds, { ...earned, ...announced.current }, seconds)
    if (ids.length === 0) return
    for (const id of ids) announced.current[id] = 'announced'
    const badges = ids.map(getBadge).filter((b) => b !== undefined)
    setQueue((q) => [...q, ...badges])
  }, [seconds, dailySeconds, earned])

  const current = queue[0] ?? null
  useEffect(() => {
    if (!current) return
    const id = setTimeout(() => setQueue((q) => q.slice(1)), ANNOUNCE_MS)
    return () => clearTimeout(id)
  }, [current])

  return current
}
