import type { KeyboardEvent } from 'react'

/**
 * 한글처럼 글자를 조합해 입력하는 중인지.
 * 조합 중 Enter 를 저장으로 처리하면 마지막 글자가 빠지거나 두 번 들어가므로 이때의 키는 무시한다.
 * (keyCode 229: 일부 환경에서 조합 중 keydown 에 isComposing 대신 붙는 값)
 */
export function isComposing(e: KeyboardEvent): boolean {
  return e.nativeEvent.isComposing || e.keyCode === 229
}

/** 조합이 끝난 상태에서 누른 키인지 (Enter·Escape 처리용) */
export function isKey(e: KeyboardEvent, key: string): boolean {
  return e.key === key && !isComposing(e)
}
