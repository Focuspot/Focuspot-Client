/**
 * 배지(업적)
 *
 * 집중을 끝낼 때마다 조건을 확인해 새로 달성한 배지를 준다.
 * 기록(dailySeconds)과 방금 끝난 세션 길이만으로 판단하므로 따로 저장할 통계가 없다.
 * 한 번 받은 배지는 기록이 바뀌어도 사라지지 않는다.
 *
 * 새 배지를 추가할 때는 BADGES 에 한 줄 넣으면 된다. id 는 저장 키이므로 바꾸지 말 것.
 */

export interface BadgeStats {
  /** 방금 끝난 세션 길이(초) */
  sessionSeconds: number
  /** 오늘 총 집중 시간(초) */
  todaySeconds: number
  /** 지금까지 총 집중 시간(초) */
  totalSeconds: number
  /** 연속 집중 일수 */
  streak: number
}

export interface Badge {
  id: string
  emoji: string
  label: string
  description: string
  achieved: (s: BadgeStats) => boolean
}

const MIN = 60
const HOUR = 3600

export const BADGES: readonly Badge[] = [
  {
    id: 'firstFocus',
    emoji: '🌱',
    label: '첫 씨앗',
    description: '처음으로 1분 넘게 집중하기',
    achieved: (s) => s.sessionSeconds >= MIN
  },
  {
    id: 'session25',
    emoji: '🍅',
    label: '뽀모도로',
    description: '한 번에 25분 집중하기',
    achieved: (s) => s.sessionSeconds >= 25 * MIN
  },
  {
    id: 'session60',
    emoji: '🎧',
    label: '몰입',
    description: '한 번에 1시간 집중하기',
    achieved: (s) => s.sessionSeconds >= HOUR
  },
  {
    id: 'session120',
    emoji: '🧘',
    label: '깊은 몰입',
    description: '한 번에 2시간 집중하기',
    achieved: (s) => s.sessionSeconds >= 2 * HOUR
  },
  {
    id: 'day3h',
    emoji: '🌸',
    label: '활짝 핀 하루',
    description: '하루에 3시간 집중하기',
    achieved: (s) => s.todaySeconds >= 3 * HOUR
  },
  {
    id: 'streak3',
    emoji: '🔥',
    label: '작심삼일 돌파',
    description: '3일 연속 집중하기',
    achieved: (s) => s.streak >= 3
  },
  {
    id: 'streak7',
    emoji: '📅',
    label: '일주일 습관',
    description: '7일 연속 집중하기',
    achieved: (s) => s.streak >= 7
  },
  {
    id: 'streak30',
    emoji: '🏆',
    label: '한 달 개근',
    description: '30일 연속 집중하기',
    achieved: (s) => s.streak >= 30
  },
  {
    id: 'total10h',
    emoji: '🌿',
    label: '새싹 정원사',
    description: '누적 10시간 집중하기',
    achieved: (s) => s.totalSeconds >= 10 * HOUR
  },
  {
    id: 'total50h',
    emoji: '🌳',
    label: '숲 가꾸기',
    description: '누적 50시간 집중하기',
    achieved: (s) => s.totalSeconds >= 50 * HOUR
  },
  {
    id: 'total100h',
    emoji: '🪴',
    label: '집중의 화분',
    description: '누적 100시간 집중하기',
    achieved: (s) => s.totalSeconds >= 100 * HOUR
  }
]

export function getBadge(id: string): Badge | undefined {
  return BADGES.find((b) => b.id === id)
}

/** 아직 받지 않았고 이번에 조건을 채운 배지 id (BADGES 순서대로) */
export function findNewBadges(stats: BadgeStats, earned: Record<string, string>): string[] {
  return BADGES.filter((b) => !(b.id in earned) && b.achieved(stats)).map((b) => b.id)
}

export function sumSeconds(daily: Record<string, number>): number {
  return Object.values(daily).reduce((sum, s) => sum + s, 0)
}
