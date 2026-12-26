// 답이 느릴 때 어디서 오래 걸리는지 보기 위한 시간 기록 (사용자 데이터 폴더의 ai-timing.log).
// 개발 모드에서만 남긴다 (설치한 앱에서는 FOCUSPOT_AI_TIMING=1 일 때만).
// 시간과 설정만 적고, 질문·답 내용은 적지 않는다.

import { existsSync, readFileSync, writeFileSync } from 'fs'

const MAX_LINES = 30

export interface Timing {
  /** 모델 불러오기. 미리 켤 때 쓴 시간도 포함 (이미 켜져 있었으면 0) */
  loadMs: number
  /** 고정 프롬프트 준비 (저장된 것을 불러오거나 새로 읽기) */
  prepareMs: number
  /** 답 만들기 */
  answerMs: number
  /** 계산 장치: cpu, vulkan, metal … */
  device: string
  threads: number
}

/** @param firstMs 질문부터 첫 글자가 보이기까지 (글자가 안 나왔으면 null) */
export function recordTiming(
  path: string,
  timing: Timing,
  waitMs: number,
  firstMs: number | null,
  now = new Date()
): void {
  const s = (ms: number): string => `${(ms / 1000).toFixed(1)}초`
  const line =
    `${now.toISOString()} 첫 글자 ${firstMs === null ? '-' : s(firstMs)} · 기다린 시간 ${s(waitMs)} · 불러오기 ${s(timing.loadMs)} · ` +
    `프롬프트 ${s(timing.prepareMs)} · 답 ${s(timing.answerMs)} · ${timing.device} · 스레드 ${timing.threads}`
  try {
    const lines = existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean) : []
    writeFileSync(path, [...lines, line].slice(-MAX_LINES).join('\n') + '\n')
  } catch {
    // 기록에 실패해도 답에는 영향 없음
  }
}
