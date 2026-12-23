// 설치 파일에 넣을 AI 모델 준비 — models/ 에 모델 파일을 둔다 (git 에는 올리지 않음, 1.5GB)
//
// 사용법: npm run model   (build:win · build:mac 등이 자동으로 실행)
//  1) models/ 에 이미 있으면 그대로 사용
//  2) ~/focuspot-models/ 에 있으면 복사 (개발용 위치)
//  3) 없으면 Hugging Face 에서 내려받기
// 어느 경우든 SHA256 이 다르면 실패시켜, 바뀌거나 깨진 모델이 설치 파일에 들어가지 않게 한다.

/* eslint-disable @typescript-eslint/explicit-function-return-type -- .mjs 에는 타입을 쓸 수 없음 */

import { createHash } from 'node:crypto'
import { constants, createReadStream, createWriteStream, existsSync, mkdirSync } from 'node:fs'
import { copyFile, rename, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'

const FILE = 'kakaocorp.kanana-1.5-2.1b-instruct-2505.Q4_K_M.gguf'
const SHA256 = '24d3db59d0af2c85c0afc0bbc99da1174b73ef6728bce2650bd91bec28ad1c81'
// 저장소가 나중에 바뀌어도 같은 파일을 받도록 커밋까지 고정
const URL =
  'https://huggingface.co/DevQuasar/kakaocorp.kanana-1.5-2.1b-instruct-2505-GGUF/resolve/' +
  `4d3b6203857d893ebfcaca6c51901e3ea1d00d00/${FILE}`

const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'models', FILE)
const temp = `${target}.part`

async function isValid(path) {
  if (!existsSync(path)) return false
  const hash = createHash('sha256')
  await pipeline(createReadStream(path), hash)
  return hash.digest('hex') === SHA256
}

async function main() {
  if (await isValid(target)) return console.log('[model] 이미 준비됨')
  mkdirSync(dirname(target), { recursive: true })

  const local = join(homedir(), 'focuspot-models', FILE)
  if (existsSync(local)) {
    console.log('[model] ~/focuspot-models 에서 복사')
    await copyFile(local, temp, constants.COPYFILE_FICLONE)
  } else {
    console.log('[model] 내려받는 중 (1.5GB)…')
    const response = await fetch(URL)
    if (!response.ok || !response.body) throw new Error(`내려받기 실패: ${response.status}`)
    await pipeline(Readable.fromWeb(response.body), createWriteStream(temp))
  }

  if (!(await isValid(temp))) {
    await rm(temp, { force: true })
    throw new Error('모델 파일의 SHA256 이 다릅니다')
  }
  await rename(temp, target)
  console.log('[model] 준비 완료')
}

await main()
