// 일상 질문 모음으로 앱 프롬프트(src/main/ai/prompt.ts)의 답을 확인
// 사용법: node daily.mjs <모델.gguf> [--cpu]
import { getLlama, LlamaChatSession } from 'node-llama-cpp'
import { initialHistory, normalizeQuestion, MAX_TOKENS } from '../../src/main/ai/prompt.ts'
import { displayWidth, fitAnswer, BUBBLE_CHARS } from '../../src/main/ai/text.ts'

const QUESTIONS = [
  // 지식
  '광합성이 뭐야?',
  '피타고라스 정리 알려줘',
  '세계에서 제일 높은 산은?',
  '달까지 거리는?',
  '셰익스피어 대표작은?',
  '뽀모도로 기법이 뭐야?',
  '미분이 뭐야?',
  'git commit이 뭐야?',
  '파이썬 리스트 정렬 방법',
  '고양이 평균 수명은?',
  'apple 뜻',
  '"I am so tired" 해석',
  '17*23은',
  '카페인 하루 권장량은?',
  '우주는 얼마나 커?',
  // 일상·추천
  '점심 뭐 먹지?',
  '영화 추천해 줘',
  '공부할 때 들을 음악 추천',
  '스트레칭 방법 알려줘',
  '재밌는 얘기 해 줘',
  '너 이름이 뭐야?',
  '심심해',
  '오늘 날씨 어때?',
  '비트코인 지금 얼마야?',
  // 기분
  '공부하기 싫어',
  '시험 망했어',
  '너무 졸려',
  '오늘 3시간 했어',
  // 수다
  '오늘 뭐 하지?',
  '주말에 놀러 갈 곳 추천',
  '친구랑 싸웠어',
  '나 오늘 생일이야',
  '게임 추천해 줘',
  '오늘 하루 종일 놀았어',
  '커피 마실까 말까?',
  '고양이가 좋아 강아지가 좋아?',
  '외로워',
  '넌 뭘 할 수 있어?',
  // 앱
  'focusPot 배지 어디서 봐?',
  '타이머 멈추려면?'
]

const [, , modelPath, ...rest] = process.argv
const llama = await getLlama({ gpu: rest.includes('--cpu') ? false : 'auto' })
const model = await llama.loadModel({ modelPath })
const context = await model.createContext({ contextSize: 2048 })
const session = new LlamaChatSession({ contextSequence: context.getSequence() })
let unknown = 0
let study = 0
let long = 0
for (const raw of QUESTIONS) {
  const q = normalizeQuestion(raw)
  session.setChatHistory(initialHistory(q))
  const a = fitAnswer(
    await session.prompt(q, { maxTokens: MAX_TOKENS, budgets: { thoughtTokens: 0 } })
  )
  const bad = /모르겠|알 수 없|모르/.test(a)
  if (bad) unknown++
  if (/공부|집중/.test(a) && !/공부|집중|뽀모도로|focusPot/.test(raw)) study++
  if (displayWidth(a) > BUBBLE_CHARS) long++
  console.log(`${bad ? '✗' : ' '} ${raw} → ${a}`)
}
console.log(
  `\n모른다는 답: ${unknown}/${QUESTIONS.length} · 묻지 않은 공부 얘기: ${study} · 2줄 넘는 답: ${long}/${QUESTIONS.length}`
)
await llama.dispose()
