/**
 * AI 계산에 쓸 CPU 스레드 수. 논리 프로세서의 1/4, 최소 2 · 최대 4.
 * 제한이 없으면 다른 앱이 느려지고(윈도우에서 CPU 60%), 2개로만 묶으면 코어가 많은 PC에서도
 * 답이 13초 넘게 걸렸다. 4개를 넘으면 메모리 속도에 막혀 별로 빨라지지 않는다.
 */
export function threadCount(logicalProcessors: number): number {
  return Math.min(4, Math.max(2, Math.floor(logicalProcessors / 4)))
}
