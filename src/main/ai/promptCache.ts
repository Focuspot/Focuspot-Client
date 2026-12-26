// 고정 프롬프트(말투·예시·앱 정보)를 모델이 읽은 상태를 파일로 저장해 두고 다시 쓴다.
//
// 모델은 안 쓰면 꺼지므로, 저장해 두지 않으면 켜질 때마다 긴 프롬프트를 처음부터 다시 읽어
// CPU 를 오래 쓴다 (첫 답 CPU 작업의 약 3/4). 사용자의 질문·대화는 저장하지 않는다.
// 저장·불러오기에 실패해도 답은 해야 하므로 여기서 오류를 던지지 않는다.

import { createHash } from 'crypto'
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'fs'
import { join } from 'path'

/** node-llama-cpp 의 LlamaContextSequence 중 쓰는 부분 */
export interface StateSequence {
  saveStateToFile(path: string): Promise<unknown>
  loadStateFromFile(path: string, acceptRisk: { acceptRisk: true }): Promise<void>
  clearHistory(): Promise<void>
}

/** 모델·프롬프트·설정 중 하나라도 바뀌면 이름이 달라져 새로 만든다 */
export function cacheFileName(kind: string, parts: unknown[]): string {
  const hash = createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16)
  return `${kind}-${hash}.bin`
}

/** 저장된 상태를 불러온다. 없거나 실패하면 false */
export async function restoreState(
  sequence: StateSequence,
  dir: string,
  file: string
): Promise<boolean> {
  const path = join(dir, file)
  if (!existsSync(path)) return false
  // 깨진 파일은 프로세스를 통째로 죽일 수 있다. 읽는 동안 이름을 바꿔 두면
  // 그런 일이 생겨도 다음에는 파일이 없는 것으로 보고 새로 만든다.
  const loading = `${path}.loading`
  try {
    renameSync(path, loading)
    await sequence.loadStateFromFile(loading, { acceptRisk: true })
    renameSync(loading, path)
    return true
  } catch (error) {
    console.error('[ai cache] 불러오기 실패', error)
    rmSync(loading, { force: true })
    await sequence.clearHistory()
    return false
  }
}

/** 지금 상태를 저장하고, 같은 종류의 예전 파일(프롬프트가 바뀌기 전 등)을 지운다 */
export async function storeState(
  sequence: StateSequence,
  dir: string,
  file: string
): Promise<void> {
  const temp = join(dir, `${file}.tmp`)
  try {
    mkdirSync(dir, { recursive: true })
    await sequence.saveStateToFile(temp)
    renameSync(temp, join(dir, file)) // 다 쓴 뒤에 이름을 바꿔 반쪽 파일이 남지 않게
    const kind = file.slice(0, file.lastIndexOf('-') + 1)
    for (const name of readdirSync(dir)) {
      if (name.startsWith(kind) && name !== file) rmSync(join(dir, name), { force: true })
    }
  } catch (error) {
    console.error('[ai cache] 저장 실패', error)
    rmSync(temp, { force: true })
  }
}
