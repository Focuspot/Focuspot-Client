// AI 친구 — 모델을 실행하는 별도 프로세스 (Electron utilityProcess)
//
// 메인 프로세스가 질문이 있을 때만 이 프로세스를 띄우고, 한동안 안 쓰면 통째로 종료한다.
// 프로세스를 끝내야 모델 메모리(약 1.5~2.5GB)가 완전히 돌아온다.
// 네이티브 모듈(node-llama-cpp)은 이 프로세스에만 있고, 화면(렌더러)과는 직접 연결되지 않는다.

import { statSync } from 'fs'
import type {
  Llama,
  LlamaChatSession,
  LlamaContext,
  LlamaContextSequence,
  LlamaModel
} from 'node-llama-cpp'
import { constants, setPriority } from 'os'
import { basename } from 'path'
import type { Turn } from './memory'
import {
  MAX_TOKENS,
  fixedHistory,
  initialHistory,
  normalizeQuestion,
  promptKind,
  type PromptKind
} from './prompt'
import { cacheFileName, restoreState, storeState } from './promptCache'

/** 계산에 쓰는 CPU 코어 수. 제한하지 않으면 코어를 전부 써서 다른 앱이 느려진다 */
const THREADS = 2
const CONTEXT_SIZE = 2048

// 다른 앱이 CPU 를 필요로 하면 양보한다
try {
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL)
} catch {
  // 우선순위를 못 바꿔도 답하는 데는 문제없음
}

/** 메인 → 워커: 질문 */
export interface AskRequest {
  type: 'ask'
  id: number
  modelPath: string
  /** 읽은 프롬프트를 저장해 두는 폴더 */
  cacheDir: string
  question: string
  /** 바로 앞에 나눈 대화 (오래된 순) */
  turns: Turn[]
}

/** 메인 → 워커 */
export type WorkerMessage = AskRequest | { type: 'shutdown' }

/** 워커 → 메인 */
export type AskResponse = { id: number; ok: true; answer: string } | { id: number; ok: false }

interface Loaded {
  llama: Llama
  model: LlamaModel
  context: LlamaContext
  sequence: LlamaContextSequence
  session: LlamaChatSession
  modelPath: string
  /** 지금 읽혀 있는 고정 프롬프트 */
  kind: PromptKind | null
}

let loaded: Promise<Loaded> | null = null

async function load(modelPath: string): Promise<Loaded> {
  // node-llama-cpp 는 ES 모듈 전용이라 동적 import 로 불러온다
  const { getLlama, LlamaChatSession } = await import('node-llama-cpp')
  const llama = await getLlama({ maxThreads: THREADS })
  // useMmap 을 끄면 원본 파일과 계산용으로 정리한 모델이 메모리에 같이 잡히지 않는다
  // (맥 CPU 전용 측정: 3.1GB → 2.1GB, 속도·답은 같음)
  const model = await llama.loadModel({ modelPath, useMmap: false })
  // 한 번 묻고 한 번 답하는 구조라 대화 기억 공간은 작게 (메모리 절약)
  const context = await model.createContext({ contextSize: CONTEXT_SIZE, threads: THREADS })
  const sequence = context.getSequence()
  const session = new LlamaChatSession({ contextSequence: sequence })
  return { llama, model, context, sequence, session, modelPath, kind: null }
}

/** 고정 프롬프트를 읽어 둔 상태로 만든다. 저장된 것이 있으면 불러오고, 없으면 읽어서 저장 */
async function preparePrompt(current: Loaded, kind: PromptKind, cacheDir: string): Promise<void> {
  if (current.kind === kind) return
  const { llama, sequence, session, modelPath } = current
  const history = fixedHistory(kind)
  const file = cacheFileName(kind, [
    basename(modelPath),
    statSync(modelPath).size,
    llama.llamaCppRelease.release,
    llama.gpu,
    CONTEXT_SIZE,
    history
  ])
  if (!(await restoreState(sequence, cacheDir, file))) {
    session.setChatHistory(history)
    await session.preloadPrompt('')
    await storeState(sequence, cacheDir, file)
  }
  current.kind = kind
}

async function ask({ modelPath, cacheDir, question, turns }: AskRequest): Promise<string> {
  if (!loaded) loaded = load(modelPath)
  let current: Loaded
  try {
    current = await loaded
  } catch (error) {
    loaded = null // 다음 질문 때 다시 시도
    throw error
  }
  const q = normalizeQuestion(question)
  await preparePrompt(current, promptKind(q, turns), cacheDir)
  // 질문마다 대화 기록을 새로 만들고, 최근 대화만 이어 붙인다 (./memory)
  current.session.setChatHistory(initialHistory(q, turns))
  return current.session.prompt(q, { maxTokens: MAX_TOKENS, budgets: { thoughtTokens: 0 } })
}

/** 모델을 내리고 프로세스를 끝낸다 (메모리를 확실히 돌려주기 위해 프로세스째 종료) */
async function shutdown(): Promise<never> {
  try {
    const current = await loaded
    await current?.llama.dispose()
  } catch {
    // 정리 실패와 상관없이 종료
  }
  process.exit(0)
}

process.parentPort.on('message', async ({ data }: { data: WorkerMessage }) => {
  if (data.type === 'shutdown') return void shutdown()
  let response: AskResponse
  try {
    response = { id: data.id, ok: true, answer: await ask(data) }
  } catch (error) {
    console.error('[ai worker]', error)
    response = { id: data.id, ok: false }
  }
  process.parentPort.postMessage(response)
})
