// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ErrorBoundary from '../../src/renderer/src/components/ErrorBoundary'
import CharacterAvatar from '../../src/renderer/src/components/CharacterAvatar'

afterEach(cleanup)

function Boom(): React.JSX.Element {
  throw new Error('테스트 오류')
}

function mockFocuspot(): { exitOverlay: ReturnType<typeof vi.fn>; quit: ReturnType<typeof vi.fn> } {
  const api = {
    enterOverlay: vi.fn(),
    exitOverlay: vi.fn(),
    quit: vi.fn(),
    saveSession: vi.fn(),
    takeSession: vi.fn(async () => null),
    onSystemPause: vi.fn(() => () => {}),
    askAi: vi.fn(async () => ({ ok: false as const, reason: 'no-model' as const })),
    warmAi: vi.fn()
  }
  window.focuspot = api
  return api
}

describe('ErrorBoundary (오류 화면)', () => {
  it('오류가 없으면 그대로 보여준다', () => {
    render(
      <ErrorBoundary>
        <p>정상 화면</p>
      </ErrorBoundary>
    )
    expect(screen.getByText('정상 화면')).toBeTruthy()
  })

  it('오류가 나면 안내 화면 + 창 크기 복귀 + 오류 내용', () => {
    const api = mockFocuspot()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    )
    expect(screen.getByText('앗, 문제가 생겼어요')).toBeTruthy()
    expect(screen.getByText(/테스트 오류/)).toBeTruthy()
    expect(api.exitOverlay).toHaveBeenCalled()
    fireEvent.click(screen.getByText('앱 종료'))
    expect(api.quit).toHaveBeenCalled()
  })

  it('집중 중(오버레이) 오류일 때만 "집중 시간 저장" 안내', () => {
    mockFocuspot()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.location.hash = '#/overlay'
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    )
    expect(screen.queryByText('진행 중이던 집중 시간은 저장돼 있어요')).toBeTruthy()
    cleanup()
    window.location.hash = '#/'
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    )
    expect(screen.queryByText('진행 중이던 집중 시간은 저장돼 있어요')).toBeNull()
  })
})

describe('CharacterAvatar (일시정지 반응)', () => {
  it('집중 중에는 캐릭터만', () => {
    const { container } = render(<CharacterAvatar src="cat.webp" paused={false} />)
    expect(container.querySelector('canvas')).toBeNull()
  })

  it('쉬는 중 이미지가 없으면 멈춤(canvas)으로 대신', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container } = render(<CharacterAvatar src="cat.webp" paused />)
    expect(container.querySelector('canvas')).not.toBeNull()
    expect(container.querySelector('img[alt=character]')!.className).toContain('invisible')
  })

  it('쉬는 중 이미지가 있으면 그 이미지로 바뀐다', () => {
    const { container, rerender } = render(
      <CharacterAvatar src="cat.webp" stillSrc="cat_rest.png" paused={false} />
    )
    const rest = container.querySelector('img[src="cat_rest.png"]')!
    expect(rest.className).toContain('opacity-0')
    rerender(<CharacterAvatar src="cat.webp" stillSrc="cat_rest.png" paused />)
    expect(rest.className).toContain('opacity-100')
    expect(container.querySelector('img[alt=character]')!.className).toContain('opacity-0')
    expect(container.querySelector('canvas')).toBeNull()
  })

  it('멈춘 장면은 기본으로 흐리게, 결과 화면(dimFrozen=false)은 선명하게', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container, rerender } = render(<CharacterAvatar src="cat.webp" paused />)
    expect(container.querySelector('canvas')!.className).toContain('grayscale')
    rerender(<CharacterAvatar src="cat.webp" paused dimFrozen={false} />)
    expect(container.querySelector('canvas')!.className).not.toContain('grayscale')
  })

  it('처음부터 멈춤이면 이미지를 다 불러온 뒤 장면을 그린다', () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container } = render(<CharacterAvatar src="cat.webp" paused />)
    const img = container.querySelector('img[alt=character]') as HTMLImageElement
    Object.defineProperty(img, 'complete', { value: true })
    Object.defineProperty(img, 'naturalWidth', { value: 320 })
    Object.defineProperty(img, 'naturalHeight', { value: 320 })
    getContext.mockClear()
    fireEvent.load(img)
    expect(getContext).toHaveBeenCalled()
  })
})
