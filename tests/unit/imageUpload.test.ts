// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  detectKind,
  formatBytes,
  getExtension,
  processCharacterImage,
  UPLOAD_LIMITS
} from '../../src/renderer/src/utils/imageUpload'

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG = [0xff, 0xd8, 0xff, 0xe0]
const GIF = [...'GIF89a'].map((c) => c.charCodeAt(0))
const WEBP = [...'RIFF']
  .map((c) => c.charCodeAt(0))
  .concat(
    [0, 0, 0, 0],
    [...'WEBP'].map((c) => c.charCodeAt(0))
  )

function fileOf(name: string, header: number[], size = header.length): File {
  const bytes = new Uint8Array(size)
  bytes.set(header)
  return new File([bytes], name)
}

describe('getExtension', () => {
  it('소문자 확장자', () => {
    expect(getExtension('a.PNG')).toBe('png')
    expect(getExtension('my.photo.jpeg')).toBe('jpeg')
    expect(getExtension('noext')).toBe('')
  })
})

describe('detectKind (파일 앞부분 바이트로 실제 형식 판별)', () => {
  it('png · jpeg · gif · webp', () => {
    expect(detectKind(new Uint8Array(PNG))).toBe('png')
    expect(detectKind(new Uint8Array(JPEG))).toBe('jpeg')
    expect(detectKind(new Uint8Array(GIF))).toBe('gif')
    expect(detectKind(new Uint8Array(WEBP))).toBe('webp')
  })
  it('그 외·너무 짧은 파일은 null', () => {
    expect(detectKind(new TextEncoder().encode('BM......'))).toBeNull()
    expect(detectKind(new TextEncoder().encode('<svg xmlns'))).toBeNull()
    expect(detectKind(new Uint8Array([0x89, 0x50]))).toBeNull()
  })
})

describe('formatBytes', () => {
  it('KB / MB', () => {
    expect(formatBytes(1024)).toBe('1KB')
    expect(formatBytes(2 * 1024 * 1024)).toBe('2MB')
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.5MB')
  })
})

describe('processCharacterImage (업로드 검증)', () => {
  it('허용하지 않는 확장자 거부', async () => {
    const r = await processCharacterImage(fileOf('old.bmp', [0x42, 0x4d]))
    expect(r).toEqual({ ok: false, error: 'PNG, JPG, GIF, WebP 파일만 올릴 수 있어요.' })
  })

  it('이름만 바꾼 파일 거부 (PNG 내용을 .gif 로)', async () => {
    const r = await processCharacterImage(fileOf('renamed.gif', PNG))
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toContain('확장자와 달라요')
  })

  it('이미지가 아닌 파일 거부', async () => {
    const r = await processCharacterImage(new File(['hello'], 'fake.png'))
    expect(r.ok).toBe(false)
  })

  it(`GIF 용량 초과 거부 + WebP 안내`, async () => {
    const r = await processCharacterImage(
      fileOf('big.gif', GIF, UPLOAD_LIMITS.animatedMaxBytes + 1)
    )
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toContain('2MB 이하만')
    expect(!r.ok && r.error).toContain('WebP로 바꾸면')
  })

  it('WebP 용량 초과는 WebP 안내 없이 거부', async () => {
    const r = await processCharacterImage(
      fileOf('big.webp', WEBP, UPLOAD_LIMITS.animatedMaxBytes + 1)
    )
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).not.toContain('WebP로 바꾸면')
  })

  it('PNG 원본 10MB 초과 거부', async () => {
    const r = await processCharacterImage(fileOf('huge.png', PNG, UPLOAD_LIMITS.staticMaxBytes + 1))
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toContain('10MB 이하만')
  })

  it('기준값', () => {
    expect(UPLOAD_LIMITS).toMatchObject({
      animatedMaxBytes: 2 * 1024 * 1024,
      animatedMaxSize: 640,
      staticOutputSize: 256
    })
  })
})
