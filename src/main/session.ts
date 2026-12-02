/**
 * 진행 중 집중 세션 값 검증 (Electron 에 의존하지 않아 단위 테스트 가능)
 */
export const DAY_MS = 24 * 60 * 60 * 1000

export type ActiveSession = { accumulatedMs: number; startedAt: number | null; lastSeenAt: number }

/** 화면에서 온 값이 올바른 세션 모양인지 확인하고 필요한 값만 남김 */
export function sanitizeSession(value: unknown): ActiveSession | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  const isTime = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0
  if (typeof v.accumulatedMs !== 'number' || !Number.isFinite(v.accumulatedMs)) return null
  if (v.accumulatedMs < 0 || v.accumulatedMs > DAY_MS) return null
  if (!(v.startedAt === null || isTime(v.startedAt)) || !isTime(v.lastSeenAt)) return null
  return { accumulatedMs: v.accumulatedMs, startedAt: v.startedAt, lastSeenAt: v.lastSeenAt }
}
