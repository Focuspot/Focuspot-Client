/**
 * 캐릭터 이미지 업로드 검증
 *
 * 기준 (Notion "캐릭터 이미지 처리 설계" 문서와 동일)
 * - 허용 확장자: png, jpg, jpeg, gif, webp
 * - 확장자뿐 아니라 파일 앞부분 바이트로 실제 형식을 확인
 * - GIF / WebP (움직일 수 있음): 2MB 이하, 640×640 이하 — 넘으면 거부
 * - PNG / JPG: 원본 10MB 이하 → 가운데 정사각형으로 잘라 256×256 WebP로 자동 축소
 * (앱에 포함되는 기본 캐릭터는 더 엄격하게 512×512, 1MB 이하 WebP — 이 검증을 거치지 않음)
 */

export type ImageKind = 'png' | 'jpeg' | 'gif' | 'webp'

export const UPLOAD_LIMITS = {
  animatedMaxBytes: 2 * 1024 * 1024,
  animatedMaxSize: 640,
  staticMaxBytes: 10 * 1024 * 1024,
  staticOutputSize: 256
} as const

export const ACCEPT_ATTR = '.png,.jpg,.jpeg,.gif,.webp,image/png,image/jpeg,image/gif,image/webp'

const EXTENSION_KIND: Record<string, ImageKind> = {
  png: 'png',
  jpg: 'jpeg',
  jpeg: 'jpeg',
  gif: 'gif',
  webp: 'webp'
}

const MIME: Record<ImageKind, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp'
}

export type UploadResult = { ok: true; dataUrl: string } | { ok: false; error: string }

export function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot === -1 ? '' : fileName.slice(dot + 1).toLowerCase()
}

/** 파일 앞부분 바이트(매직 넘버)로 실제 이미지 형식 판별 */
export function detectKind(bytes: Uint8Array): ImageKind | null {
  const ascii = (start: number, end: number): string =>
    String.fromCharCode(...bytes.slice(start, end))

  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b)
  )
    return 'png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'jpeg'
  if (bytes.length >= 6 && (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a')) return 'gif'
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp'
  return null
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${parseFloat((bytes / 1024 / 1024).toFixed(1))}MB`
  return `${Math.ceil(bytes / 1024)}KB`
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (): void => resolve(reader.result as string)
    reader.onerror = (): void => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

// CSP(img-src 'self' data:)가 blob: 주소를 막으므로 data URL 로 읽어서 확인한다
async function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  return img
}

/** 가운데를 정사각형으로 잘라 size×size WebP data URL 로 변환 */
function toSquareWebp(img: HTMLImageElement, size: number): string {
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const out = Math.min(size, side) // 작은 이미지는 키우지 않음
  const canvas = document.createElement('canvas')
  canvas.width = out
  canvas.height = out
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    img,
    (img.naturalWidth - side) / 2,
    (img.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    out,
    out
  )
  return canvas.toDataURL('image/webp', 0.9)
}

export async function processCharacterImage(file: File): Promise<UploadResult> {
  // 1. 확장자
  const expected = EXTENSION_KIND[getExtension(file.name)]
  if (!expected) {
    return { ok: false, error: 'PNG, JPG, GIF, WebP 파일만 올릴 수 있어요.' }
  }

  // 2. 실제 형식 (확장자만 바꾼 파일 차단)
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const actual = detectKind(header)
  if (actual !== expected) {
    return {
      ok: false,
      error: '파일 내용이 확장자와 달라요. 올바른 이미지 파일인지 확인해 주세요.'
    }
  }

  // 3. 크기
  const isAnimated = actual === 'gif' || actual === 'webp'
  const maxBytes = isAnimated ? UPLOAD_LIMITS.animatedMaxBytes : UPLOAD_LIMITS.staticMaxBytes
  if (file.size > maxBytes) {
    // 큰 GIF는 WebP로 바꾸면 같은 화질에 훨씬 작아짐 (예: 3.4MB GIF → 0.5MB WebP)
    const tip = actual === 'gif' ? ' WebP로 바꾸면 훨씬 작아져요.' : ''
    return {
      ok: false,
      error: `${isAnimated ? 'GIF·WebP는' : 'PNG·JPG는'} ${formatBytes(maxBytes)} 이하만 올릴 수 있어요. (현재 ${formatBytes(file.size)})${tip}`
    }
  }

  let dataUrl: string
  let img: HTMLImageElement
  try {
    // 저장되는 형식 정보는 파일 이름이 아니라 실제로 확인한 형식으로
    dataUrl = await readAsDataUrl(new Blob([file], { type: MIME[actual] }))
    img = await loadImage(dataUrl)
  } catch {
    return { ok: false, error: '이미지를 읽을 수 없어요. 파일이 손상되지 않았는지 확인해 주세요.' }
  }

  if (isAnimated) {
    const max = UPLOAD_LIMITS.animatedMaxSize
    if (img.naturalWidth > max || img.naturalHeight > max) {
      return {
        ok: false,
        error: `GIF·WebP는 ${max}×${max} 이하만 올릴 수 있어요. (현재 ${img.naturalWidth}×${img.naturalHeight})`
      }
    }
    return { ok: true, dataUrl }
  }

  // 정지 이미지는 자동 축소
  return { ok: true, dataUrl: toSquareWebp(img, UPLOAD_LIMITS.staticOutputSize) }
}
