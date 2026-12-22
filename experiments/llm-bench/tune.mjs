// 앱 AI 설정(대화 기억 공간·배치·KV 캐시 형식·스레드)별 메모리·속도 비교
//
// 사용법: node tune.mjs <모델.gguf> [--cpu]
// 설정마다 새 프로세스로 실행해 메모리를 깨끗하게 잰다. 프롬프트는 앱과 같은 src/main/ai/prompt.ts 를 쓴다.

import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const CONFIGS = {
  '기본 (ctx 2048)': { contextSize: 2048 },
  'ctx 1024': { contextSize: 1024 },
  'ctx 1024 + batch 128': { contextSize: 1024, batchSize: 128 },
  'ctx 1024 + KV q8_0': {
    contextSize: 1024,
    experimentalKvCacheKeyType: 'Q8_0',
    experimentalKvCacheValueType: 'Q8_0'
  },
  'ctx 1024 + batch 128 + KV q8_0': {
    contextSize: 1024,
    batchSize: 128,
    experimentalKvCacheKeyType: 'Q8_0',
    experimentalKvCacheValueType: 'Q8_0'
  }
}

const QUESTIONS = [
  '3*4는',
  '재귀 함수가 뭐야?',
  'ubiquitous 뜻 알려줘',
  '좀 졸려',
  'focusPot 배지 어디서 봐?',
  '타이머 잠깐 멈추려면 어떻게 해?'
]

const [, , modelPath, ...rest] = process.argv
const cpuOnly = rest.includes('--cpu')
const child = rest.find((a) => a.startsWith('--config='))?.slice(9)

if (!child) {
  // 부모: 설정마다 자식 프로세스 실행
  for (const name of Object.keys(CONFIGS)) {
    const out = execFileSync(
      process.execPath,
      [fileURLToPath(import.meta.url), modelPath, `--config=${name}`, ...(cpuOnly ? ['--cpu'] : [])],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    )
    console.log(out.trim())
  }
} else {
  const { getLlama, LlamaChatSession } = await import('node-llama-cpp')
  const { initialHistory, normalizeQuestion, MAX_TOKENS } = await import(
    '../../src/main/ai/prompt.ts'
  )
  const mb = () => Math.round(process.memoryUsage().rss / 1024 / 1024)
  const t0 = performance.now()
  const llama = await getLlama({ gpu: cpuOnly ? false : 'auto' })
  const model = await llama.loadModel({ modelPath })
  const context = await model.createContext(CONFIGS[child])
  const session = new LlamaChatSession({ contextSequence: context.getSequence() })
  const loadMs = performance.now() - t0
  let peak = mb()
  const times = []
  const answers = []
  const promptTokens = {
    normal: model.tokenize(JSON.stringify(initialHistory('재귀'))).length,
    app: model.tokenize(JSON.stringify(initialHistory('focusPot'))).length
  }
  for (const raw of QUESTIONS) {
    const q = normalizeQuestion(raw)
    session.setChatHistory(initialHistory(q))
    const s = performance.now()
    const a = await session.prompt(q, {
      maxTokens: MAX_TOKENS,
      budgets: { thoughtTokens: 0 },
      customStopTriggers: ['\n']
    })
    times.push(performance.now() - s)
    answers.push(a.trim())
    peak = Math.max(peak, mb())
  }
  const avgRest = times.slice(1).reduce((x, y) => x + y, 0) / (times.length - 1)
  console.log(
    `[${child}] ${cpuOnly ? 'CPU' : 'GPU'} · 실제 ctx ${context.contextSize} · 불러오기 ${(loadMs / 1000).toFixed(1)}초 · ` +
      `첫 답 ${(times[0] / 1000).toFixed(2)}초 · 이후 평균 ${(avgRest / 1000).toFixed(2)}초 · 최대 메모리 ${peak}MB · ` +
      `프롬프트 약 ${promptTokens.normal}/${promptTokens.app}토큰(일반/앱)\n   답: ${answers.join(' | ')}`
  )
  await llama.dispose()
}
