// AI 친구의 짧은 기억 (Electron 없이 테스트할 수 있게 분리)
//
// 모델은 스스로 기억하지 못해서, 최근 질문과 답을 다음 질문에 같이 건네 맥락을 이어 준다.
// 모델이 내려가도 이어지도록 메인 프로세스가 들고 있고, 파일로는 저장하지 않는다.

/** 주고받은 말 한 쌍 */
export interface Turn {
  question: string
  answer: string
}

/** 기억하는 대화 수. 많으면 느려지고 작은 모델이 헷갈리기 쉽다 */
export const MAX_TURNS = 3
/** 마지막 대화 후 이만큼 지나면 잊는다 (한참 뒤 새 질문에 옛 얘기가 섞이지 않게) */
export const MEMORY_MS = 5 * 60 * 1000

export class ChatMemory {
  private turns: Turn[] = []
  private lastAt = 0
  /** 잊을 때마다 바뀌는 번호. 답을 기다리는 사이에 잊었으면 그 답은 기억하지 않는다 */
  private generation = 0

  /** 지금 이어 갈 대화 (오래된 순) */
  recall(now = Date.now()): { turns: Turn[]; generation: number } {
    if (now - this.lastAt > MEMORY_MS) this.turns = []
    return { turns: [...this.turns], generation: this.generation }
  }

  remember(turn: Turn, generation: number, now = Date.now()): void {
    if (generation !== this.generation) return
    this.turns = [...this.turns, turn].slice(-MAX_TURNS)
    this.lastAt = now
  }

  forget(): void {
    this.turns = []
    this.generation++
  }
}
