import { describe, expect, it } from 'vitest'
import { displayWidth, fitAnswer, sanitizeQuestion, MAX_ANSWER_CHARS } from '../../src/main/ai/text'
import { initialHistory, isAppQuestion, normalizeQuestion } from '../../src/main/ai/prompt'
import { parseAiQuestion } from '../../src/renderer/src/utils/aiQuestion'

describe('parseAiQuestion (말풍선 "?" 질문)', () => {
  it.each([
    ['? 너 뭐해?', '너 뭐해?'],
    ['?3*4는', '3*4는'],
    ['  ？ 전각 물음표  ', '전각 물음표'],
    ['?? 두 개', '두 개'],
    ['?', '']
  ])('%s → %s', (input, question) => {
    expect(parseAiQuestion(input)).toBe(question)
  })
  it('?로 시작하지 않으면 그냥 한마디', () => {
    expect(parseAiQuestion('집중 중 🔥')).toBeNull()
    expect(parseAiQuestion('이거 뭐야?')).toBeNull()
  })
})

describe('sanitizeQuestion (메인으로 넘어온 질문 검사)', () => {
  it('문자열만, 앞뒤 공백 제거', () => {
    expect(sanitizeQuestion('  3*4는 ')).toBe('3*4는')
  })
  it.each([[''], ['   '], [123], [null], [{ q: 'x' }], ['가'.repeat(101)]])('%s 거부', (v) => {
    expect(sanitizeQuestion(v)).toBeNull()
  })
})

describe('fitAnswer (말풍선 2줄에 맞게)', () => {
  it('짧은 답은 그대로', () => {
    expect(fitAnswer('12')).toBe('12')
    expect(fitAnswer('  자기 자신을 호출하는 함수야.  ')).toBe('자기 자신을 호출하는 함수야.')
  })
  it('첫 줄만, 감싼 따옴표는 뗌', () => {
    expect(fitAnswer('"Did you finish the book?"\n\n설명...')).toBe('Did you finish the book?')
  })
  it(`${MAX_ANSWER_CHARS}자를 넘으면 단어 경계에서 자르고 …`, () => {
    const out = fitAnswer('배열은 연속된 메모리에 저장하고 연결 리스트는 노드를 링크로 이어')
    expect(displayWidth(out)).toBeLessThanOrEqual(MAX_ANSWER_CHARS)
    expect(out.endsWith('…')).toBe(true)
    expect(out).toBe('배열은 연속된 메모리에 저장하고 연결…')
  })
  it('영문은 한글보다 좁게 쳐서 더 많이 들어감', () => {
    expect(displayWidth('가나다')).toBe(3)
    expect(displayWidth('abc')).toBeCloseTo(1.8)
    expect(fitAnswer('Have you finished that book yet?')).toBe('Have you finished that book yet?')
  })
  it('띄어쓰기가 없으면 글자 수로 자름', () => {
    const out = fitAnswer('가'.repeat(40))
    expect(out).toBe(`${'가'.repeat(MAX_ANSWER_CHARS - 1)}…`)
  })
  it('빈 답은 빈 문자열', () => {
    expect(fitAnswer('\n  \n')).toBe('')
  })
})

describe('프롬프트', () => {
  it.each(['focuspot', 'Focus Pot', 'focus-pot', '포커스팟', '포커 팟', '포커팟'])(
    '%s → focusPot',
    (name) => {
      expect(normalizeQuestion(`${name} 뭐야?`)).toBe('focusPot 뭐야?')
    }
  )
  it('앱 질문일 때만 앱 정보를 붙인다', () => {
    expect(isAppQuestion('focusPot 뭐야?')).toBe(true)
    expect(isAppQuestion('배지는 어디서 봐?')).toBe(true)
    expect(isAppQuestion('재귀 함수가 뭐야?')).toBe(false)
    const [appSystem] = initialHistory('focusPot 뭐야?')
    const [plainSystem] = initialHistory('재귀 함수가 뭐야?')
    expect(appSystem).toMatchObject({ type: 'system' })
    expect(JSON.stringify(appSystem)).toContain('[focusPot 정보]')
    expect(JSON.stringify(plainSystem)).not.toContain('[focusPot 정보]')
  })
  it('예시 답은 모두 말풍선 길이 안', () => {
    for (const item of initialHistory('')) {
      if (item.type === 'model') {
        expect(displayWidth(item.response[0])).toBeLessThanOrEqual(MAX_ANSWER_CHARS)
      }
    }
  })
})
