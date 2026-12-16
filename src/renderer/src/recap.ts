/**
 * 월간·연간 돌아보기 통계
 *
 * 기간 키: 월간은 'YYYY-MM', 연간은 'YYYY'. 날짜 키('YYYY-MM-DD')가 기간 키로 시작하면 그 기간이다.
 * - 총 시간·가장 많이 한 날·연속 일수는 날짜별 합계(dailySeconds)로 계산 → 예전 기록도 포함
 * - 가장 긴 집중·쉰 시간·시간대는 집중 한 번 한 번의 기록(sessions)이 있어야 계산 가능
 *   (기록을 남기기 시작한 날부터 쌓인다)
 */
import { BADGES, type Badge } from './badges'
import { monthKey, todayKey, type RecapSeen, type SessionRecord } from './store/useAppStore'

export type PeriodKind = 'month' | 'year'

export function periodKind(key: string): PeriodKind {
  return key.length === 4 ? 'year' : 'month'
}

/** '2026-12' → '2026년 12월', '2026' → '2026년' */
export function periodLabel(key: string): string {
  const [y, m] = key.split('-')
  return m ? `${y}년 ${Number(m)}월` : `${y}년`
}

/** 기간에 속한 날짜 키들 (달력 순서) */
function daysOf(key: string): string[] {
  const [y, m] = key.split('-').map(Number)
  const start = new Date(y, m ? m - 1 : 0, 1)
  const end = m ? new Date(y, m, 1) : new Date(y + 1, 0, 1)
  const days: string[] = []
  for (const d = start; d < end; d.setDate(d.getDate() + 1)) days.push(todayKey(d))
  return days
}

/** 집중 구간을 시간대(0~23시)별 초로 나눠 더한다. 9:50~11:50 → 9시 10분, 10시 60분, 11시 50분 */
export function hourlySeconds(sessions: SessionRecord[]): number[] {
  const hours = Array<number>(24).fill(0)
  for (const s of sessions) {
    for (const [a, b] of s.runs) {
      let t = a
      while (t < b) {
        const d = new Date(t * 1000)
        const nextHour = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1)
        const until = Math.min(b, Math.floor(nextHour.getTime() / 1000))
        hours[d.getHours()] += until - t
        t = until
      }
    }
  }
  return hours
}

/** 22 → '밤 10시', 9 → '오전 9시', 0 → '밤 12시' */
export function hourLabel(h: number): string {
  const part = h < 6 ? '새벽' : h < 12 ? '오전' : h < 18 ? '오후' : '밤'
  const twelve = h % 12 === 0 ? 12 : h % 12
  return h === 0 ? '밤 12시' : `${part} ${twelve}시`
}

export function restSecondsOf(s: SessionRecord): number {
  if (s.runs.length === 0) return 0
  const span = s.end - s.runs[0][0]
  const running = s.runs.reduce((sum, [a, b]) => sum + (b - a), 0)
  return Math.max(0, span - running)
}

export interface Recap {
  key: string
  kind: PeriodKind
  totalSeconds: number
  activeDays: number
  bestDay: { key: string; seconds: number } | null
  longestStreak: number
  /** 월간: 날짜별, 연간: 월별 합계 */
  bars: { label: string; seconds: number }[]
  badges: Badge[]
  /** 집중 한 번 한 번의 기록이 있을 때만 */
  sessionCount: number
  longestSession: number | null
  restSeconds: number | null
  peakHour: number | null
}

export function buildRecap(
  key: string,
  dailySeconds: Record<string, number>,
  sessions: SessionRecord[],
  badges: Record<string, string>
): Recap {
  const kind = periodKind(key)
  const days = daysOf(key)

  let totalSeconds = 0
  let activeDays = 0
  let bestDay: Recap['bestDay'] = null
  let streak = 0
  let longestStreak = 0
  for (const day of days) {
    const sec = dailySeconds[day] ?? 0
    totalSeconds += sec
    if (sec > 0) {
      activeDays++
      streak++
      longestStreak = Math.max(longestStreak, streak)
      if (!bestDay || sec > bestDay.seconds) bestDay = { key: day, seconds: sec }
    } else {
      streak = 0
    }
  }

  const bars =
    kind === 'month'
      ? days.map((day) => ({
          label: String(Number(day.slice(8))),
          seconds: dailySeconds[day] ?? 0
        }))
      : Array.from({ length: 12 }, (_, i) => {
          const m = `${key}-${String(i + 1).padStart(2, '0')}`
          return {
            label: `${i + 1}월`,
            seconds: days
              .filter((d) => d.startsWith(m))
              .reduce((s, d) => s + (dailySeconds[d] ?? 0), 0)
          }
        })

  // 세션은 끝낸 날짜 기준 (dailySeconds 에 더해진 날과 같음)
  const inPeriod = sessions.filter((s) => todayKey(new Date(s.end * 1000)).startsWith(key))
  const hours = hourlySeconds(inPeriod)
  const peakSeconds = Math.max(...hours)
  const hasSessions = inPeriod.length > 0

  return {
    key,
    kind,
    totalSeconds,
    activeDays,
    bestDay,
    longestStreak,
    bars,
    badges: BADGES.filter((b) => badges[b.id]?.startsWith(key)),
    sessionCount: inPeriod.length,
    longestSession: hasSessions ? Math.max(...inPeriod.map((s) => s.focus)) : null,
    restSeconds: hasSessions ? inPeriod.reduce((sum, s) => sum + restSecondsOf(s), 0) : null,
    peakHour: hasSessions && peakSeconds > 0 ? hours.indexOf(peakSeconds) : null
  }
}

/** 기록이 있는 기간들 (최신순). 진행 중인 이번 달·올해도 포함 */
export function listPeriods(dailySeconds: Record<string, number>): {
  months: string[]
  years: string[]
} {
  const days = Object.keys(dailySeconds).filter((d) => dailySeconds[d] > 0)
  const desc = (a: string, b: string): number => b.localeCompare(a)
  return {
    months: [...new Set(days.map((d) => d.slice(0, 7)))].sort(desc),
    years: [...new Set(days.map((d) => d.slice(0, 4)))].sort(desc)
  }
}

/**
 * 새 달·새해 첫 실행 때 띄울 돌아보기 (월간 먼저, 그다음 연간).
 * 이미 봤거나 그 기간에 기록이 없으면 띄우지 않는다. 지난 기간만 본다 (밀린 달을 한꺼번에 띄우지 않음).
 */
export function pendingRecaps(
  dailySeconds: Record<string, number>,
  seen: RecapSeen,
  now = new Date()
): string[] {
  const hasRecord = (key: string): boolean =>
    Object.keys(dailySeconds).some((d) => d.startsWith(key) && dailySeconds[d] > 0)
  const pending: string[] = []
  const prevMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))
  if (prevMonth > seen.month && hasRecord(prevMonth)) pending.push(prevMonth)
  const prevYear = now.getFullYear() - 1
  if (prevYear > seen.year && hasRecord(String(prevYear))) pending.push(String(prevYear))
  return pending
}
