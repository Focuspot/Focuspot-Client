// 로컬 공부 친구용 작은 LLM 측정 스크립트
//
// 사용법:
//   node bench.mjs <모델.gguf> [--cpu] [--limit N]
//     --cpu    GPU를 끄고 CPU로만 실행 (GPU 없는 윈도우 노트북과 비슷한 조건)
//     --limit  앞에서부터 N개 질문만
//
// 재는 것: 불러오기 시간, 첫 글자까지 시간, 초당 토큰, 답 전체 시간, 메모리(불러온 뒤 / 내린 뒤)
// 프롬프트: prompt.mjs
// 결과: results/<모델이름>-<gpu|cpu>-<프롬프트 이름>.json

import { getLlama, LlamaChatSession } from 'node-llama-cpp'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { basename } from 'node:path'
import { cpus } from 'node:os'
import { PROMPT, initialHistory, normalizeQuestion } from './prompt.mjs'

const args = process.argv.slice(2)
const modelPath = args.find((a) => !a.startsWith('--'))
const cpuOnly = args.includes('--cpu')
const limitIdx = args.indexOf('--limit')
const limit = limitIdx >= 0 ? Number(args[limitIdx + 1]) : Infinity

if (!modelPath) {
  console.error('사용법: node bench.mjs <모델.gguf> [--cpu] [--limit N]')
  process.exit(1)
}

const mb = (bytes) => Math.round(bytes / 1024 / 1024)
const rss = () => mb(process.memoryUsage().rss)

const questions = JSON.parse(await readFile(new URL('./questions.json', import.meta.url), 'utf8'))
const name = basename(modelPath).replace(/\.gguf$/, '')
const mode = cpuOnly ? 'cpu' : 'gpu'

const rssBefore = rss()
const t0 = performance.now()
const llama = await getLlama({ gpu: cpuOnly ? false : 'auto' })
const model = await llama.loadModel({ modelPath })
const context = await model.createContext({ contextSize: 4096 })
const session = new LlamaChatSession({ contextSequence: context.getSequence() })
const loadMs = performance.now() - t0
const rssLoaded = rss()
const vram = llama.gpu ? await llama.getVramState() : null

console.log(`\n[${name}] ${mode.toUpperCase()} (${llama.gpu || 'cpu'}) · 불러오기 ${(loadMs / 1000).toFixed(2)}초 · RSS ${rssBefore}→${rssLoaded}MB` +
  (vram ? ` · VRAM 사용 ${mb(vram.used)}MB` : ''))

const results = []
for (const item of questions.slice(0, limit)) {
  // 질문마다 대화 기록을 비움 (한 번 묻고 한 번 답하기)
  session.setChatHistory(initialHistory(item.q))

  let firstTokenMs = null
  const start = performance.now()
  const answer = await session.prompt(normalizeQuestion(item.q), {
    maxTokens: PROMPT.maxTokens,
    budgets: { thoughtTokens: 0 }, // 생각 모드 끄기
    onTextChunk() {
      if (firstTokenMs === null) firstTokenMs = performance.now() - start
    }
  })
  const totalMs = performance.now() - start
  const tokens = model.tokenize(answer).length
  const genMs = totalMs - (firstTokenMs ?? 0)
  const tps = genMs > 0 ? tokens / (genMs / 1000) : 0

  results.push({ ...item, a: answer.trim(), firstTokenMs: Math.round(firstTokenMs ?? totalMs), totalMs: Math.round(totalMs), tokens, tps: Number(tps.toFixed(1)) })
  console.log(`#${item.id} [${item.category}] ${(totalMs / 1000).toFixed(1)}초 · 첫 글자 ${((firstTokenMs ?? totalMs) / 1000).toFixed(2)}초 · ${tps.toFixed(1)} tok/s`)
  console.log(`  Q: ${item.q}\n  A: ${answer.trim().replace(/\n+/g, ' ')}`)
}

await context.dispose()
await model.dispose()
await llama.dispose()
const rssAfter = rss()

const avg = (k) => results.reduce((s, r) => s + r[k], 0) / results.length
const summary = {
  model: name,
  mode,
  prompt: PROMPT.name,
  backend: llama.gpu || 'cpu',
  machine: cpus()[0].model,
  loadSec: Number((loadMs / 1000).toFixed(2)),
  rssMB: { before: rssBefore, loaded: rssLoaded, afterDispose: rssAfter },
  vramUsedMB: vram ? mb(vram.used) : null,
  avgFirstTokenSec: Number((avg('firstTokenMs') / 1000).toFixed(2)),
  avgTotalSec: Number((avg('totalMs') / 1000).toFixed(2)),
  maxTotalSec: Number((Math.max(...results.map((r) => r.totalMs)) / 1000).toFixed(2)),
  avgTokensPerSec: Number(avg('tps').toFixed(1)),
  avgTokens: Math.round(avg('tokens'))
}

console.log('\n요약', summary)
await mkdir(new URL('./results/', import.meta.url), { recursive: true })
await writeFile(new URL(`./results/${name}-${mode}-${PROMPT.name}.json`, import.meta.url), JSON.stringify({ summary, results }, null, 2))
