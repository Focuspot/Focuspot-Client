import catImg from './assets/characters/cat.webp'
import hamsterImg from './assets/characters/hamster.gif'
import dogImg from './assets/characters/dog.gif'

export const CHARACTERS = [
  { id: 'cat', image: catImg, label: '고양이' },
  { id: 'hamster', image: hamsterImg, label: '햄스터' },
  { id: 'dog', image: dogImg, label: '강아지' }
] as const

export type DefaultCharacterId = (typeof CHARACTERS)[number]['id']

/**
 * 일시정지 때 보여줄 "쉬는 중" 이미지.
 * assets/characters/ 에 `캐릭터id-rest.webp` (또는 .png / .gif) 파일을 넣으면 코드 수정 없이 자동 적용된다.
 * 예: cat-rest.webp, hamster-rest.webp — 기본 캐릭터와 같은 512×512, 1MB 이하, 같은 구도 권장.
 * 파일이 없는 캐릭터는 일시정지 순간의 장면에서 멈추고 흐려지는 방식으로 대신한다.
 */
const REST_IMAGES: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('./assets/characters/*-rest.{webp,png,gif}', {
      eager: true,
      import: 'default'
    })
  ).map(([path, url]) => [
    path
      .split('/')
      .pop()!
      .replace(/-rest\.\w+$/, ''),
    url
  ])
)

export function getCharacterImage(character: string, customImage: string | null): string {
  if (customImage) return customImage
  return (CHARACTERS.find((c) => c.id === character) ?? CHARACTERS[0]).image
}

/** 쉬는 중 이미지 (없으면 null — 직접 올린 이미지는 항상 null) */
export function getCharacterRestImage(
  character: string,
  customImage: string | null
): string | null {
  if (customImage) return null
  return REST_IMAGES[character] ?? null
}

export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** 사람이 읽기 쉬운 길이: 1시간 23분 / 12분 / 45초 */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return m > 0 ? `${h}시간 ${m}분` : `${h}시간`
  if (m > 0) return `${m}분`
  return `${seconds}초`
}
