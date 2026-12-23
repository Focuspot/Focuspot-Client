import { ChatMemory, MAX_TURNS, MEMORY_MS } from '../../src/main/ai/memory'
import { describe, expect, it } from 'vitest'
import {
  displayWidth,
  fitAnswer,
  sanitizeQuestion,
  BUBBLE_CHARS,
  MAX_ANSWER_CHARS
} from '../../src/main/ai/text'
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

describe('fitAnswer', () => {
  it('짧은 답은 그대로', () => {
    expect(fitAnswer('12')).toBe('12')
    expect(fitAnswer('  자기 자신을 호출하는 함수야.  ')).toBe('자기 자신을 호출하는 함수야.')
  })

  it('짝이 안 맞는 따옴표는 뺀다', () => {
    expect(fitAnswer('"햄릿", "오셀로"가 대표작')).toBe('햄릿, 오셀로가 대표작')
    expect(fitAnswer('"기생충" 어때?')).toBe('기생충 어때?')
  })
  it('첫 줄만, 감싼 따옴표는 뗌', () => {
    expect(fitAnswer('"Did you finish the book?"\n\n설명...')).toBe('Did you finish the book?')
  })
  it('2줄이 넘는 답도 자르지 않음 (마우스를 올리면 전문이 보임)', () => {
    const long = '배열은 연속된 메모리에 저장하고 연결 리스트는 노드를 링크로 이어'
    expect(fitAnswer(long)).toBe(long)
  })
  it('최대 길이를 넘으면 단어 경계에서 자르고 …', () => {
    const out = fitAnswer('배열은 연속된 메모리에 저장하고 연결 리스트는 노드를 링크로 이어', 22)
    expect(displayWidth(out)).toBeLessThanOrEqual(22)
    expect(out.endsWith('…')).toBe(true)
    expect(out).toBe('배열은 연속된 메모리에 저장하고 연결…')
  })
  it('영문은 한글보다 좁게 쳐서 더 많이 들어감', () => {
    expect(displayWidth('가나다')).toBe(3)
    expect(displayWidth('abc')).toBeCloseTo(1.8)
    expect(fitAnswer('Have you finished that book yet?')).toBe('Have you finished that book yet?')
  })
  it('띄어쓰기가 없으면 글자 수로 자름', () => {
    const out = fitAnswer('가'.repeat(200))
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
  it('일상 질문의 프롬프트에는 공부·집중 얘기가 없다', () => {
    expect(JSON.stringify(initialHistory('점심 뭐 먹지?'))).not.toMatch(/공부|집중|focusPot/)
  })
  it('예시 답은 모두 말풍선 길이 안', () => {
    for (const item of [...initialHistory(''), ...initialHistory('focusPot 뭐야?')]) {
      if (item.type === 'model') {
        expect(displayWidth(item.response[0])).toBeLessThanOrEqual(BUBBLE_CHARS)
      }
    }
  })
})

describe('대화 기억', () => {
  const turn = (n: number): { question: string; answer: string } => ({
    question: `질문${n}`,
    answer: `답${n}`
  })

  it('최근 대화만 오래된 순으로 기억', () => {
    const memory = new ChatMemory()
    for (let n = 1; n <= MAX_TURNS + 2; n++) memory.remember(turn(n), 0, n)
    expect(memory.recall(10).turns).toEqual([turn(3), turn(4), turn(5)])
  })
  it('마지막 대화 후 시간이 지나면 잊음', () => {
    const memory = new ChatMemory()
    memory.remember(turn(1), 0, 1000)
    expect(memory.recall(1000 + MEMORY_MS).turns).toHaveLength(1)
    expect(memory.recall(1001 + MEMORY_MS).turns).toHaveLength(0)
  })
  it('답을 기다리는 사이에 집중이 끝나면 그 답은 기억하지 않음', () => {
    const memory = new ChatMemory()
    const { generation } = memory.recall(1)
    memory.forget()
    memory.remember(turn(1), generation, 2)
    expect(memory.recall(3).turns).toHaveLength(0)
  })
  it('최근 대화를 예시 뒤, 질문 바로 앞에 붙인다', () => {
    const history = initialHistory('그거 감독이 누구야?', [
      { question: '영화 추천해 줘', answer: '기생충 어때?' }
    ])
    expect(history.slice(-2)).toEqual([
      { type: 'user', text: '영화 추천해 줘' },
      { type: 'model', response: ['기생충 어때?'] }
    ])
  })
  it('앱 얘기에 이어지는 질문이면 앱 정보도 붙이고, 화제가 바뀌면 뺀다', () => {
    const app = { question: '포커팟 배지 어디서 봐?', answer: '왼쪽 위 🏅' }
    const hasInfo = (turns: (typeof app)[]): boolean =>
      JSON.stringify(initialHistory('몇 개나 있어?', turns)).includes('[focusPot 정보]')
    expect(hasInfo([app])).toBe(true)
    expect(hasInfo([app, turn(1), turn(2)])).toBe(false)
  })
})
