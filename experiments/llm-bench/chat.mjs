// prompt.mjs의 프롬프트로 직접 대화해 보기
//
// 사용법: node chat.mjs <모델.gguf> [--cpu]
// 끝내기: 빈 줄에서 Enter 또는 Ctrl+C
// 앱과 같은 방식으로 질문마다 대화 기록을 비워요 (한 번 묻고 한 번 답하기).

import { getLlama, LlamaChatSession } from 'node-llama-cpp'
import { createInterface } from 'node:readline/promises'
import { PROMPT, initialHistory, normalizeQuestion } from './prompt.mjs'

const args = process.argv.slice(2)
const modelPath = args.find((a) => !a.startsWith('--'))
if (!modelPath) {
  console.error('사용법: node chat.mjs <모델.gguf> [--cpu]')
  process.exit(1)
}

const llama = await getLlama({ gpu: args.includes('--cpu') ? false : 'auto' })
const model = await llama.loadModel({ modelPath })
const context = await model.createContext({ contextSize: 2048 })
const session = new LlamaChatSession({ contextSequence: context.getSequence() })

console.log(`프롬프트 "${PROMPT.name}" · 빈 줄에서 Enter를 누르면 끝나요\n`)
const rl = createInterface({ input: process.stdin, output: process.stdout })

while (true) {
  let q
  try {
    q = (await rl.question('나: ')).trim()
  } catch {
    break // 입력이 닫힘 (Ctrl+D 등)
  }
  if (!q) break
  session.setChatHistory(initialHistory(q))
  process.stdout.write('AI: ')
  const start = performance.now()
  await session.prompt(normalizeQuestion(q), {
    maxTokens: PROMPT.maxTokens,
    budgets: { thoughtTokens: 0 },
    onTextChunk: (t) => process.stdout.write(t)
  })
  console.log(`  (${((performance.now() - start) / 1000).toFixed(1)}초)\n`)
}

rl.close()
await llama.dispose()
