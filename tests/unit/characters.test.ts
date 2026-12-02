import { describe, expect, it } from 'vitest'
import {
  CHARACTERS,
  getCharacterImage,
  getCharacterRestImage
} from '../../src/renderer/src/characters'

describe('캐릭터 이미지', () => {
  it('기본 캐릭터 3종', () => {
    expect(CHARACTERS.map((c) => c.id)).toEqual(['cat', 'hamster', 'dog'])
  })
  it('직접 올린 이미지가 있으면 그것을 우선', () => {
    expect(getCharacterImage('cat', 'data:image/png;base64,xx')).toBe('data:image/png;base64,xx')
  })
  it('모르는 캐릭터는 첫 번째(고양이)로', () => {
    expect(getCharacterImage('unknown', null)).toBe(CHARACTERS[0].image)
  })
  it('직접 올린 이미지는 쉬는 중 이미지가 없다', () => {
    expect(getCharacterRestImage('cat', 'data:image/png;base64,xx')).toBeNull()
  })
})
