/** 말풍선 입력이 "?"(전각 "？" 포함)로 시작하면 AI 질문. 질문 내용을 돌려주고, 아니면 null */
export function parseAiQuestion(input: string): string | null {
  const text = input.trim()
  if (!/^[?？]/.test(text)) return null
  return text.replace(/^[?？]+/, '').trim()
}
