import { formatDuration } from './characters'

/** 응원 말풍선이 떠 있는 시간(초) */
export const CHEER_SECONDS = 6

/**
 * 집중 시간이 기준점을 막 넘었을 때 보여줄 응원 문구 (기준점 후 6초 동안만).
 * 10분 · 25분 · 1시간, 그 뒤로는 30분마다.
 */
export function cheerAt(seconds: number): string | null {
  const fixed: [number, string][] = [
    [10 * 60, '10분째 집중 중 👍'],
    [25 * 60, '25분 달성! 뽀모도로 1회 🍅'],
    [60 * 60, '1시간 돌파! 🔥']
  ]
  for (const [at, text] of fixed) {
    if (seconds >= at && seconds < at + CHEER_SECONDS) return text
  }
  if (seconds > 60 * 60) {
    const at = 60 * 60 + Math.floor((seconds - 60 * 60) / 1800) * 1800
    if (at > 60 * 60 && seconds < at + CHEER_SECONDS) return `${formatDuration(at)} 돌파! 🌱`
  }
  return null
}
