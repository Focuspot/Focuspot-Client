// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { isKey } from '../../src/renderer/src/utils/keyboard'

afterEach(cleanup)

function Field({ onEnter }: { onEnter: () => void }): React.JSX.Element {
  return <input aria-label="입력" onKeyDown={(e) => isKey(e, 'Enter') && onEnter()} />
}

describe('isKey (한글 조합 중 키 무시)', () => {
  it('조합이 끝난 Enter 만 처리한다', () => {
    const onEnter = vi.fn()
    const { getByLabelText } = render(<Field onEnter={onEnter} />)
    const input = getByLabelText('입력')

    fireEvent.keyDown(input, { key: 'Enter', isComposing: true }) // "놀꺼이"의 "이" 조합 중
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 }) // 조합 중 keyCode 로만 알려 주는 환경
    expect(onEnter).not.toHaveBeenCalled()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onEnter).toHaveBeenCalledTimes(1)
  })

  it('다른 키는 처리하지 않는다', () => {
    const onEnter = vi.fn()
    const { getByLabelText } = render(<Field onEnter={onEnter} />)
    fireEvent.keyDown(getByLabelText('입력'), { key: 'a' })
    expect(onEnter).not.toHaveBeenCalled()
  })
})
