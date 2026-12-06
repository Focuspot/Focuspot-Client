import catImg from './assets/characters/cat.webp'
import hamsterImg from './assets/characters/hamster.gif'
import dogImg from './assets/characters/dog.gif'
import lesserPandaImg from './assets/characters/lesserPanda.gif'

export const CHARACTERS = [
  { id: 'cat', image: catImg, label: '고양이' },
  { id: 'hamster', image: hamsterImg, label: '햄스터' },
  { id: 'dog', image: dogImg, label: '강아지' },
  { id: 'lesserPanda', image: lesserPandaImg, label: '레서판다' }
] as const

export type DefaultCharacterId = (typeof CHARACTERS)[number]['id']

/** 상황별 정지 이미지 종류: rest = 일시정지(쉬는 중), end = 결과 화면(집중 끝) */
export type StillKind = 'rest' | 'end'

/**
 * 상황별 정지 이미지.
 * assets/characters/ 에 `캐릭터id_rest.png`, `캐릭터id_end.png` (또는 .webp / .gif) 를 넣으면
 * 코드 수정 없이 자동 적용된다. 예: lesserPanda_rest.webp, lesserPanda_end.webp
 * 권장: 512×512 WebP (화면에는 최대 96px 로 보임). 원본은 originals/ 에 두면 앱에 포함되지 않는다.
 * 파일이 없는 캐릭터와 직접 올린 이미지는 움직이는 이미지를 그 순간 장면에서 멈춰 대신 보여준다.
 */
const STILL_IMAGES: Record<StillKind, Record<string, string>> = { rest: {}, end: {} }
for (const [path, url] of Object.entries(
  import.meta.glob<string>('./assets/characters/*_{rest,end}.{webp,png,gif}', {
    eager: true,
    import: 'default'
  })
)) {
  const match = path.match(/([^/]+)_(rest|end)\.\w+$/)
  if (match) STILL_IMAGES[match[2] as StillKind][match[1]] = url
}

export function getCharacterImage(character: string, customImage: string | null): string {
  if (customImage) return customImage
  return (CHARACTERS.find((c) => c.id === character) ?? CHARACTERS[0]).image
}

/** 정지 이미지 (없으면 null — 직접 올린 이미지는 항상 null) */
export function getCharacterStillImage(
  character: string,
  customImage: string | null,
  kind: StillKind
): string | null {
  if (customImage) return null
  return STILL_IMAGES[kind][character] ?? null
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
