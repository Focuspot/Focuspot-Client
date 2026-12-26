// AI 친구 — 메인 프로세스 쪽 관리
//
// 평소에는 모델이 꺼져 있다 (자원 0). 말풍선에 "?"를 치면 워커 프로세스를 띄워 모델을 불러오고,
// 마지막 질문 후 IDLE_MS 동안 조용하면 워커를 종료해 메모리를 완전히 돌려준다.

import { app, utilityProcess, type UtilityProcess } from 'electron'
import { existsSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import type { AskResponse, WorkerMessage, WorkerResponse } from './worker'
import { ChatMemory } from './memory'
import { fitAnswer } from './text'
import { recordTiming } from './timing'

/** 마지막 질문 후 이만큼 조용하면 모델을 내린다 (테스트에서는 FOCUSPOT_AI_IDLE_MS 로 줄임) */
const IDLE_MS = Number(process.env['FOCUSPOT_AI_IDLE_MS']) || 30 * 1000
/**
 * 모델 불러오기 + 답 만들기 제한 시간. 설치 후 첫 질문은 프롬프트를 처음부터 읽어 저장하므로
 * 느린 PC에서도 끝까지 저장할 수 있게 넉넉히 둔다 (중간에 끊기면 다음에도 처음부터 읽음)
 */
const TIMEOUT_MS = 120 * 1000

const MODEL_FILE = 'kakaocorp.kanana-1.5-2.1b-instruct-2505.Q4_K_M.gguf'

/** 화면에 돌려주는 결과 */
export type AiResult =
  { ok: true; answer: string } | { ok: false; reason: 'no-model' | 'busy' | 'error' }

/**
 * 모델 파일 위치.
 * - 설치한 앱: 설치 파일에 같이 들어 있는 resources/models/
 * - 개발 모드: ~/focuspot-models/ (FOCUSPOT_LLM_MODEL 환경 변수로 다른 파일을 쓸 수 있음)
 */
function findModel(): string | null {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'models', MODEL_FILE)]
    : [process.env['FOCUSPOT_LLM_MODEL'], join(homedir(), 'focuspot-models', MODEL_FILE)]
  return candidates.find((p): p is string => !!p && existsSync(p)) ?? null
}

let worker: UtilityProcess | null = null
let idleTimer: ReturnType<typeof setTimeout> | null = null
let busy = false
let nextId = 1
const memory = new ChatMemory()

/** 워커에게 스스로 정리하고 끝내라고 한 뒤, 이만큼 지나도 살아 있으면 강제 종료 */
const FORCE_KILL_MS = 3000

function stopWorker(): void {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = null
  const child = worker
  worker = null
  if (!child) return
  // 모델을 내리고 스스로 끝나게 한다 (kill 만 하면 종료가 늦어지는 경우가 있었음)
  child.postMessage({ type: 'shutdown' } satisfies WorkerMessage)
  const force = setTimeout(() => child.kill(), FORCE_KILL_MS)
  child.once('exit', () => clearTimeout(force))
}

function startWorker(): UtilityProcess {
  const child = utilityProcess.fork(join(__dirname, 'aiWorker.js'), [], {
    serviceName: 'focusPot AI'
  })
  child.on('message', (message: WorkerResponse) => {
    // 미리 켰는데 질문을 안 하면 다시 내린다
    if (message?.type === 'warmed' && worker === child && !busy) stopAfter(IDLE_MS)
  })
  child.on('exit', () => {
    if (worker === child) worker = null
  })
  return child
}

/** 이만큼 조용하면 모델을 내린다 */
function stopAfter(ms: number): void {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = setTimeout(stopWorker, ms)
}

/** 시간 기록은 개발용. 설치한 앱에서는 FOCUSPOT_AI_TIMING=1 로 켰을 때만 남긴다 */
const shouldRecordTiming = (): boolean =>
  !app.isPackaged || process.env['FOCUSPOT_AI_TIMING'] === '1'

const cacheDir = (): string => join(app.getPath('userData'), 'ai-cache')

/** 질문을 쓰기 시작했을 때 모델을 미리 켜 둔다. 다 쓰는 동안 준비되어 답을 덜 기다린다 */
export function warmAi(): void {
  const modelPath = findModel()
  if (!modelPath || busy) return
  const child = worker ?? (worker = startWorker())
  const { turns } = memory.recall()
  child.postMessage({
    type: 'warm',
    modelPath,
    cacheDir: cacheDir(),
    turns
  } satisfies WorkerMessage)
  stopAfter(TIMEOUT_MS) // 준비가 끝나면(warmed) IDLE_MS 로 줄인다
}

/**
 * 질문 하나에 답한다. 한 번에 하나만 처리 (작은 PC에서 두 개를 동시에 돌리면 둘 다 느려짐)
 * @param onPartial 답을 만드는 동안 지금까지의 글을 받는다
 */
export async function askAi(
  question: string,
  onPartial: (text: string) => void
): Promise<AiResult> {
  const modelPath = findModel()
  if (!modelPath) return { ok: false, reason: 'no-model' }
  if (busy) return { ok: false, reason: 'busy' }
  busy = true
  if (idleTimer) clearTimeout(idleTimer)

  const child = worker ?? (worker = startWorker())
  const id = nextId++
  const { turns, generation } = memory.recall()
  const startedAt = Date.now()
  let shown = '' // 지금까지 화면에 보낸 글
  let firstMs: number | null = null // 첫 글자가 나오기까지 걸린 시간
  try {
    const response = await new Promise<AskResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup()
        reject(new Error('timeout'))
      }, TIMEOUT_MS)
      const onMessage = (message: WorkerResponse): void => {
        if (message?.type === 'partial' && message.id === id) {
          const text = fitAnswer(message.text)
          if (!text || text === shown) return
          shown = text
          firstMs ??= Date.now() - startedAt
          onPartial(text)
          return
        }
        if (message?.type !== 'answer' || message.id !== id) return
        cleanup()
        resolve(message)
      }
      const onExit = (): void => {
        cleanup()
        reject(new Error('worker exited'))
      }
      const cleanup = (): void => {
        clearTimeout(timer)
        child.off('message', onMessage)
        child.off('exit', onExit)
      }
      child.on('message', onMessage)
      child.on('exit', onExit)
      child.postMessage({
        type: 'ask',
        id,
        modelPath,
        cacheDir: cacheDir(),
        question,
        turns
      } satisfies WorkerMessage)
    })
    if (!response.ok) return { ok: false, reason: 'error' }
    if (shouldRecordTiming()) {
      recordTiming(
        join(app.getPath('userData'), 'ai-timing.log'),
        response.timing,
        Date.now() - startedAt,
        firstMs
      )
    }
    const answer = fitAnswer(response.answer)
    if (!answer) return { ok: false, reason: 'error' }
    memory.remember({ question, answer }, generation)
    return { ok: true, answer }
  } catch {
    stopWorker() // 멈췄거나 죽은 워커는 버리고 다음 질문 때 새로 띄움
    return { ok: false, reason: 'error' }
  } finally {
    busy = false
    if (worker) stopAfter(IDLE_MS)
  }
}

/** 나눈 대화를 잊는다 (집중을 끝냈을 때) */
export function forgetChat(): void {
  memory.forget()
}

/** 앱 종료 때 워커도 정리 */
export function shutdownAi(): void {
  stopWorker()
}
