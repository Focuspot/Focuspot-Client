import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'
import { formatTime, getCharacterImage, getCharacterStillImage } from '../characters'
import { runsUntil, useStopwatch } from '../hooks/useStopwatch'
import CharacterAvatar from '../components/CharacterAvatar'
import { cheerAt } from '../cheers'
import { useBadgeAnnouncements } from '../hooks/useBadgeAnnouncements'
import { isKey } from '../utils/keyboard'
import { parseAiQuestion } from '../utils/aiQuestion'

/** AI 답을 말풍선에 보여 주는 시간 */
const AI_ANSWER_MS = 15_000

/** AI 답을 못 받았을 때 말풍선 문구 */
const AI_FAILED = {
  'no-model': 'AI 모델이 아직 없어요',
  busy: '아직 생각 중이야',
  error: '지금은 답하기 어려워'
} as const

const AI_LABEL = { thinking: 'AI가 생각 중', writing: 'AI가 답하는 중', answer: 'AI 답' } as const

/** 생각 중 → 답하는 중(만드는 대로 보여 줌) → 답 */
type AiBubble = { status: 'thinking' } | { status: 'writing' | 'answer'; text: string }

/** 말풍선 글이 2줄에서 잘렸는지 */
function isClipped(bubble: HTMLElement | null): boolean {
  const text = bubble?.querySelector<HTMLElement>('[data-bubble-text]')
  return !!text && text.scrollHeight > text.clientHeight
}

function OverlayMain(): React.JSX.Element {
  const navigate = useNavigate()
  const nickname = useAppStore((state) => state.nickname)
  const character = useAppStore((state) => state.character)
  const customImage = useAppStore((state) => state.customImage)
  const finishSession = useAppStore((state) => state.finishSession)

  const { seconds, isRunning, clock, toggle, pause } = useStopwatch()
  const [bubble, setBubble] = useState('')
  const [showInput, setShowInput] = useState(false)
  const [bubbleInput, setBubbleInput] = useState('')
  // AI 친구: 말풍선에 "?"로 시작해 쓰면 질문, 답은 말풍선으로 잠깐 보여 줌
  const [ai, setAi] = useState<AiBubble | null>(null)
  // 말풍선에 마우스를 올리면, 2줄에 다 안 들어가는 글은 전문을 펼쳐 보여 준다
  const [hovered, setHovered] = useState(false)
  const [clipped, setClipped] = useState(false)
  const bubbleRef = useRef<HTMLButtonElement>(null)
  const mounted = useRef(true)

  const characterImage = getCharacterImage(character, customImage)
  const restImage = getCharacterStillImage(character, customImage, 'rest')

  // 집중 중 배지 조건을 채우면 5초간 말풍선으로 알림 (내가 쓴 말보다도 우선, 끝나면 원래대로)
  const announcing = useBadgeAnnouncements(seconds)

  // 말풍선: 내가 쓴 말이 항상 우선. 없으면 쉬는 중 안내 → 시간대별 응원 → "+ 한마디"
  // 펼쳐 볼 수 있는 글 (AI 답 또는 내가 쓴 말)
  const fullText = announcing || ai?.status === 'thinking' ? '' : ai ? ai.text : bubble
  const expanded = hovered && clipped && !showInput && fullText !== ''

  const autoBubble = bubble ? null : !isRunning ? '잠깐 쉬는 중 ☕' : cheerAt(seconds)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // AI 답은 잠깐 보여 주고 닫는다. 마우스를 올려 읽는 동안에는 닫지 않고, 떼면 다시 센다
  useEffect(() => {
    if (ai?.status !== 'answer' || hovered) return
    const id = setTimeout(() => setAi(null), AI_ANSWER_MS)
    return () => clearTimeout(id)
  }, [ai, hovered])

  useEffect(() => {
    window.focuspot.enterOverlay()
    return () => {
      window.focuspot.exitOverlay()
    }
  }, [])

  // 컴퓨터가 잠자기/화면 잠금에 들어가면 자동 일시정지
  useEffect(() => window.focuspot.onSystemPause(pause), [pause])

  // 진행 중 세션 저장 — 앱이 갑자기 꺼져도 다음 실행 때 기록되도록
  // 시작·일시정지 때 바로, 실행 중에는 5초마다, 창이 닫히기 직전에 한 번 더 저장
  useEffect(() => {
    const save = (): void =>
      window.focuspot.saveSession({
        accumulatedMs: clock.accumulatedMs,
        startedAt: clock.startedAt,
        lastSeenAt: Date.now()
      })
    save()
    const id = setInterval(save, 5000)
    window.addEventListener('beforeunload', save)
    return () => {
      clearInterval(id)
      window.removeEventListener('beforeunload', save)
    }
  }, [clock])

  const askAi = async (question: string): Promise<void> => {
    setAi({ status: 'thinking' })
    const result = await window.focuspot.askAi(question, (text) => {
      if (!mounted.current) return
      setAi({ status: 'writing', text })
      // 마우스를 올려 둔 채 글이 2줄을 넘기면 바로 펼쳐지게 다시 잰다
      requestAnimationFrame(() => setClipped(isClipped(bubbleRef.current)))
    })
    if (!mounted.current) return
    setAi({ status: 'answer', text: result.ok ? result.answer : AI_FAILED[result.reason] })
  }

  /** 마우스가 말풍선 위에 있을 때, 글이 2줄에서 잘렸는지 잰다 */
  const checkClipped = (): void => {
    setHovered(true)
    setClipped(isClipped(bubbleRef.current))
  }

  const handleBubbleInput = (value: string): void => {
    const next = value.slice(0, 30)
    // "?"를 치는 순간 AI를 미리 켜서, 질문을 다 쓸 때쯤 준비되게 한다
    if (parseAiQuestion(bubbleInput) === null && parseAiQuestion(next) !== null) {
      window.focuspot.warmAi()
    }
    setBubbleInput(next)
  }

  const handleBubbleSubmit = (): void => {
    const question = parseAiQuestion(bubbleInput)
    setShowInput(false)
    setBubbleInput('')
    // "?"로 시작하면 내 말풍선은 그대로 두고 AI에게 질문 (답이 끝나기 전에는 새 질문을 받지 않음)
    if (question !== null) {
      if (question && (!ai || ai.status === 'answer')) void askAi(question)
      return
    }
    setBubble(bubbleInput.trim())
  }

  const handleFinish = (): void => {
    window.focuspot.saveSession(null)
    finishSession(seconds, runsUntil(clock))
    navigate('/result')
  }

  return (
    <div className="drag relative flex h-screen select-none flex-col items-center justify-center text-ink">
      {/* 말풍선: 두 줄 말풍선 높이만큼 자리를 고정하고 아래에 붙여,
          말풍선이 없거나 한 줄·두 줄이어도 캐릭터 위치가 바뀌지 않게 한다 */}
      <div className="flex h-[51px] items-end justify-center">
        <button
          ref={bubbleRef}
          className="no-drag mb-2 max-w-[140px]"
          onMouseEnter={checkClipped}
          onMouseMove={checkClipped}
          onMouseLeave={() => setHovered(false)}
          onClick={() => {
            // AI 답이 떠 있으면 닫고 입력창을 연다
            if (ai?.status === 'answer') setAi(null)
            setBubbleInput(bubble)
            setShowInput(true)
          }}
        >
          {announcing ? (
            <div
              role="status"
              className="relative animate-badge-pop rounded-2xl bg-clay-light px-3 py-1.5 text-[11px] font-bold leading-snug text-clay-dark shadow-float motion-reduce:animate-none"
            >
              <span className="line-clamp-2 break-all">
                {announcing.emoji} {announcing.label} 달성!
              </span>
              <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-clay-light" />
            </div>
          ) : ai ? (
            <div
              role="status"
              aria-label={AI_LABEL[ai.status]}
              aria-busy={ai.status === 'writing'} // 화면 읽기는 완성된 답만
              className="relative rounded-2xl bg-surface px-3 py-1.5 text-[11px] font-medium leading-snug text-ink shadow-float ring-1 ring-clay/50"
            >
              <span
                data-bubble-text
                // 답은 문장이라 단어 단위로 줄바꿈 (너무 긴 단어만 글자 단위로)
                className={`line-clamp-2 break-keep [overflow-wrap:anywhere] ${
                  ai.status === 'thinking'
                    ? 'animate-pulse text-ink-muted motion-reduce:animate-none'
                    : ''
                }`}
              >
                {ai.status === 'thinking' ? '생각 중…' : ai.text}
              </span>
              <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-surface" />
            </div>
          ) : bubble ? (
            <div className="relative rounded-2xl bg-surface px-3 py-1.5 text-[11px] font-medium leading-snug text-ink shadow-float">
              <span data-bubble-text className="line-clamp-2 break-all">
                {bubble}
              </span>
              <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-surface" />
            </div>
          ) : autoBubble ? (
            <div
              role="status"
              className="relative rounded-2xl bg-sage-light px-3 py-1.5 text-[11px] font-semibold leading-snug text-sage-dark shadow-float"
            >
              <span className="line-clamp-2 break-all">{autoBubble}</span>
              <span className="absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-sage-light" />
            </div>
          ) : (
            <div className="rounded-full border border-dashed border-ink-muted/60 bg-surface/70 px-2.5 py-0.5 text-[10px] font-medium text-ink-soft backdrop-blur-sm transition hover:bg-surface">
              + 한마디
            </div>
          )}
          {/* 전문: 창 크기는 그대로 두고 맨 위에서 아래로 캐릭터를 덮으며 펼친다 (원래 말풍선이 뒤로 비치지 않는 높이).
              버튼 안에 있어 펼쳐진 글 위로 마우스를 옮겨도 닫히지 않는다 */}
          {expanded && (
            <div
              aria-hidden
              data-testid="bubble-full"
              className={`absolute inset-x-2 top-1 z-10 flex max-h-[200px] min-h-[54px] items-center justify-center overflow-y-auto break-keep rounded-2xl bg-surface px-3 py-2 text-[11px] font-medium leading-snug text-ink shadow-float [overflow-wrap:anywhere] ${
                ai ? 'ring-1 ring-clay/50' : ''
              }`}
            >
              {fullText}
            </div>
          )}
        </button>
      </div>

      {/* 캐릭터 */}
      <div className="relative">
        <CharacterAvatar
          src={characterImage}
          paused={!isRunning}
          stillSrc={restImage}
          className="h-16 w-16 shadow-float ring-[3px] ring-surface"
        />
        {!isRunning && (
          <span
            aria-hidden
            className="absolute -top-1 -right-2 animate-zz text-[11px] font-black text-ink-soft"
          >
            zZ
          </span>
        )}
        <span
          className={`absolute bottom-0 right-0 h-4 w-4 rounded-full border-[3px] border-surface ${
            isRunning ? 'bg-sage' : 'bg-amber-400'
          }`}
        />
      </div>

      {nickname && (
        <p className="mt-1.5 max-w-[140px] truncate rounded-full bg-surface/85 px-2 py-0.5 text-[10px] font-semibold text-ink-soft shadow-card backdrop-blur-sm">
          {nickname}
        </p>
      )}

      {/* 타이머 컨트롤 */}
      <div className="no-drag mt-2 flex items-center gap-1 rounded-full bg-surface py-1 pl-1 pr-1 shadow-float">
        <button
          onClick={toggle}
          title={isRunning ? '일시정지' : '다시 시작'}
          className="flex items-center gap-1.5 rounded-full px-2 py-1 transition hover:bg-cream-100"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isRunning ? 'animate-pulse-dot bg-sage' : 'bg-amber-400'
            }`}
          />
          <span
            className={`font-mono text-[13px] font-bold tabular-nums ${
              isRunning ? 'text-ink' : 'text-ink-muted'
            }`}
          >
            {formatTime(seconds)}
          </span>
        </button>
        <button
          onClick={handleFinish}
          title="집중 끝내기"
          className="flex h-6 w-6 items-center justify-center rounded-full bg-clay text-white transition hover:bg-clay-dark"
        >
          <span className="h-2 w-2 rounded-[2px] bg-white" />
        </button>
      </div>

      {/* 말풍선 입력 팝업 */}
      {showInput && (
        <div className="no-drag absolute inset-0 flex items-end justify-center pb-3">
          <div className="w-[92%] rounded-2xl border border-cream-300 bg-cream-50 p-2.5 shadow-float">
            <input
              value={bubbleInput}
              onChange={(e) => handleBubbleInput(e.target.value)}
              onKeyDown={(e) => {
                if (isKey(e, 'Enter')) handleBubbleSubmit()
                if (isKey(e, 'Escape')) setShowInput(false)
              }}
              placeholder="지금 뭐 하고 있나요?"
              autoFocus
              className="mb-1 w-full rounded-xl border border-cream-300 bg-surface px-2.5 py-1.5 text-[11px] text-ink outline-hidden focus:border-clay"
            />
            <p className="mb-1.5 px-1 text-[9px] text-ink-muted">?로 시작하면 AI에게 질문해요</p>
            <div className="flex gap-1.5">
              <button
                onClick={() => setShowInput(false)}
                className="flex-1 rounded-lg py-1.5 text-[11px] font-medium text-ink-muted hover:bg-cream-100"
              >
                취소
              </button>
              <button
                onClick={handleBubbleSubmit}
                className="flex-1 rounded-lg bg-clay py-1.5 text-[11px] font-semibold text-white hover:bg-clay-dark"
              >
                완료
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default OverlayMain
