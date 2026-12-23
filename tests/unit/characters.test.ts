import { describe, expect, it } from 'vitest'
import {
  CHARACTERS,
  getCharacterImage,
  getCharacterStillImage
} from '../../src/renderer/src/characters'

const CUSTOM = 'data:image/png;base64,xx'

describe('캐릭터 이미지', () => {
  it('기본 캐릭터 4종', () => {
    expect(CHARACTERS.map((c) => c.id)).toEqual(['cat', 'hamster', 'dog', 'lesserPanda'])
  })
  it('직접 올린 이미지가 있으면 그것을 우선', () => {
    expect(getCharacterImage('cat', CUSTOM)).toBe(CUSTOM)
  })
  it('모르는 캐릭터는 첫 번째(고양이)로', () => {
    expect(getCharacterImage('unknown', null)).toBe(CHARACTERS[0].image)
  })
})

describe('정지 이미지 (_rest / _end)', () => {
  it('파일이 있는 캐릭터는 _rest, _end 이미지를 찾는다', () => {
    expect(getCharacterStillImage('lesserPanda', null, 'rest')).toMatch(/lesserPanda_rest\.webp/)
    expect(getCharacterStillImage('lesserPanda', null, 'end')).toMatch(/lesserPanda_end\.webp/)
    expect(getCharacterStillImage('hamster', null, 'rest')).toMatch(/hamster_rest\.webp/)
    expect(getCharacterStillImage('hamster', null, 'end')).toMatch(/hamster_end\.webp/)
  })
  it('기본 캐릭터는 모두 _rest, _end 이미지가 있다', () => {
    for (const { id } of CHARACTERS) {
      expect(getCharacterStillImage(id, null, 'rest')).toContain(`${id}_rest.`)
      expect(getCharacterStillImage(id, null, 'end')).toContain(`${id}_end.`)
    }
  })
  it('파일이 없는 캐릭터는 null (→ 움직이는 이미지를 멈춰서 대신)', () => {
    expect(getCharacterStillImage('unknown', null, 'rest')).toBeNull()
    expect(getCharacterStillImage('unknown', null, 'end')).toBeNull()
  })
  it('직접 올린 이미지는 항상 null', () => {
    expect(getCharacterStillImage('lesserPanda', CUSTOM, 'rest')).toBeNull()
    expect(getCharacterStillImage('lesserPanda', CUSTOM, 'end')).toBeNull()
  })
})
