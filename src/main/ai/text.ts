// AI 질문·답 텍스트 다듬기 (Electron 없이 테스트할 수 있게 분리)

/** 말풍선에 들어가는 답 최대 길이 (너비 140px·글자 11px·2줄 기준 한글 약 22자) */
export const MAX_ANSWER_CHARS = 22

/** 화면에서 차지하는 폭 (한글·이모지 = 1, 영문·숫자·기호 = 0.6, 공백 = 0.4) */
function charWidth(ch: string): number {
  if (ch === ' ') return 0.4
  return ch.charCodeAt(0) < 128 ? 0.6 : 1
}

/** 문자열이 화면에서 차지하는 폭 (한글 글자 수 기준) */
export function displayWidth(text: string): number {
  return Array.from(text).reduce((sum, ch) => sum + charWidth(ch), 0)
}

/** 질문 최대 글자 수 (말풍선 입력이 30자라 "?"를 빼면 그보다 짧음, 여유 있게) */
export const MAX_QUESTION_CHARS = 100

/** 메인 프로세스로 넘어온 질문 검사. 문자열이고 비어 있지 않으며 너무 길지 않아야 함 */
export function sanitizeQuestion(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const q = value.trim()
  if (!q || q.length > MAX_QUESTION_CHARS) return null
  return q
}

/**
 * 모델 답을 말풍선에 맞게 다듬는다.
 * 첫 줄만 쓰고, 감싼 따옴표를 떼고, 화면 폭으로 너무 길면 단어 경계에서 잘라 "…"을 붙인다.
 * 영문은 한글보다 좁아서 글자 수가 아니라 폭으로 잰다.
 * (프롬프트로 20자 이내를 부탁하지만 작은 모델은 가끔 넘긴다)
 */
export function fitAnswer(raw: string, max = MAX_ANSWER_CHARS): string {
  let text = (raw.split('\n').find((line) => line.trim()) ?? '').trim()
  text = text.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim()
  if (displayWidth(text) <= max) return text
  // "…" 자리(1)를 남기고 폭이 넘치기 직전까지
  let head = ''
  for (const ch of Array.from(text)) {
    if (displayWidth(head + ch) > max - 1) break
    head += ch
  }
  const space = head.lastIndexOf(' ')
  const cut = space >= head.length / 2 ? head.slice(0, space) : head
  return `${cut.replace(/[\s,.·]+$/, '')}…`
}
