import { ChatMemory, MAX_TURNS, MEMORY_MS } from '../../src/main/ai/memory'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  displayWidth,
  fitAnswer,
  sanitizeQuestion,
  BUBBLE_CHARS,
  MAX_ANSWER_CHARS
} from '../../src/main/ai/text'
import {
  fixedHistory,
  initialHistory,
  isAppQuestion,
  normalizeQuestion,
  promptKind
} from '../../src/main/ai/prompt'
import {
  cacheFileName,
  restoreState,
  storeState,
  type StateSequence
} from '../../src/main/ai/promptCache'
import { threadCount } from '../../src/main/ai/threads'
import { recordTiming } from '../../src/main/ai/timing'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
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
  it('만드는 중인 글도 다듬는다 (따옴표가 아직 안 닫힘, 아직 글자가 없음)', () => {
    expect(['"', '"기생', '"기생충"', '"기생충" 어때?'].map((t) => fitAnswer(t))).toEqual([
      '',
      '기생',
      '기생충',
      '기생충 어때?'
    ])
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

describe('고정 프롬프트 저장 (promptCache)', () => {
  let dir: string
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'focuspot-cache-'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  const fakeSequence = (over: Partial<StateSequence> = {}): StateSequence => ({
    saveStateToFile: async (path) => writeFileSync(path, 'state'),
    loadStateFromFile: vi.fn(async () => {}),
    clearHistory: vi.fn(async () => {}),
    ...over
  })

  it('질문·대화가 달라도 앞부분은 고정 프롬프트와 같다 (저장한 상태를 다시 쓸 수 있음)', () => {
    const turns = [{ question: '영화 추천해 줘', answer: '기생충 어때?' }]
    for (const q of ['그거 감독이 누구야?', 'focusPot 배지 어디서 봐?']) {
      const fixed = fixedHistory(promptKind(q, turns))
      expect(initialHistory(q, turns).slice(0, fixed.length)).toEqual(fixed)
      expect(JSON.stringify(fixed)).not.toContain('기생충')
    }
  })

  it('저장한 뒤 불러오고, 내용이 바뀌면 이름이 달라진다', async () => {
    const file = cacheFileName('chat', ['model', 1])
    expect(cacheFileName('chat', ['model', 2])).not.toBe(file)
    const seq = fakeSequence()
    expect(await restoreState(seq, dir, file)).toBe(false)
    await storeState(seq, dir, file)
    expect(await restoreState(seq, dir, file)).toBe(true)
    expect(readdirSync(dir)).toEqual([file])
  })

  it('새로 저장하면 같은 종류의 예전 파일만 지운다', async () => {
    const [old, next, other] = [
      cacheFileName('chat', [1]),
      cacheFileName('chat', [2]),
      cacheFileName('app', [1])
    ]
    for (const file of [old, other, next]) await storeState(fakeSequence(), dir, file)
    expect(readdirSync(dir).sort()).toEqual([other, next].sort())
  })

  it('불러오기에 실패하면 파일을 지우고 처음부터 읽게 한다', async () => {
    const file = cacheFileName('chat', [1])
    await storeState(fakeSequence(), dir, file)
    const seq = fakeSequence({ loadStateFromFile: () => Promise.reject(new Error('깨짐')) })
    expect(await restoreState(seq, dir, file)).toBe(false)
    expect(seq.clearHistory).toHaveBeenCalled()
    expect(readdirSync(dir)).toEqual([])
  })

  it('불러오는 중에는 원래 이름이 없다 (그때 프로세스가 죽어도 다음엔 새로 만듦)', async () => {
    const file = cacheFileName('chat', [1])
    await storeState(fakeSequence(), dir, file)
    let visible = true
    const seq = fakeSequence({
      loadStateFromFile: async () => {
        visible = existsSync(join(dir, file))
      }
    })
    await restoreState(seq, dir, file)
    expect(visible).toBe(false)
  })

  it('저장에 실패해도 오류를 던지지 않는다', async () => {
    const seq = fakeSequence({ saveStateToFile: () => Promise.reject(new Error('디스크 꽉 참')) })
    await expect(storeState(seq, dir, 'chat-1.bin')).resolves.toBeUndefined()
    expect(readdirSync(dir)).toEqual([])
  })
})

describe('threadCount (CPU 스레드 수)', () => {
  it.each([
    [2, 2],
    [8, 2],
    [12, 3],
    [16, 4],
    [24, 4]
  ])('논리 프로세서 %i개 → %i개', (logical, threads) => {
    expect(threadCount(logical)).toBe(threads)
  })
})

describe('recordTiming (시간 기록)', () => {
  it('최근 30번만 남긴다', () => {
    const dir = mkdtempSync(join(tmpdir(), 'focuspot-timing-'))
    const path = join(dir, 'ai-timing.log')
    const timing = { loadMs: 1500, prepareMs: 200, answerMs: 900, device: 'cpu', threads: 4 }
    for (let i = 1; i <= 35; i++) recordTiming(path, timing, i * 1000, 800)
    const lines = readFileSync(path, 'utf8').trim().split('\n')
    expect(lines).toHaveLength(30)
    expect(lines[29]).toContain(
      '첫 글자 0.8초 · 기다린 시간 35.0초 · 불러오기 1.5초 · 프롬프트 0.2초 · 답 0.9초 · cpu · 스레드 4'
    )
    rmSync(dir, { recursive: true, force: true })
  })
})
