import { useState } from 'react'
import type { Badge } from '../badges'

const CONFETTI_COLORS = ['bg-clay', 'bg-sage', 'bg-amber-400', 'bg-clay-light', 'bg-sage-light']
const PIECES = 28

/** 색종이 조각: 무작위 대신 순번으로 흩어 놓아 매번 같은 모양 (테스트·스크린샷이 흔들리지 않게) */
function Confetti(): React.JSX.Element {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-0">
      {Array.from({ length: PIECES }, (_, i) => {
        const left = (i * 37) % 100
        const style = {
          left: `${left}%`,
          animationDelay: `${(i % 7) * 70}ms`,
          '--x': `${((i * 53) % 80) - 40}px`,
          '--r': `${(i % 2 ? 1 : -1) * (180 + ((i * 47) % 360))}deg`
        } as React.CSSProperties
        return (
          <span
            key={i}
            style={style}
            className={`absolute -top-3 h-2.5 w-1.5 animate-confetti rounded-[2px] motion-reduce:hidden ${
              CONFETTI_COLORS[i % CONFETTI_COLORS.length]
            } ${i % 3 === 0 ? 'w-2.5 rounded-full' : ''}`}
          />
        )
      })}
    </div>
  )
}

interface Props {
  badges: Badge[]
  onClose: () => void
}

/** 새 배지 축하 팝업. 여러 개면 하나씩 넘겨 본다 */
function BadgeCelebration({ badges, onClose }: Props): React.JSX.Element {
  const [index, setIndex] = useState(0)
  const badge = badges[index]
  const isLast = index === badges.length - 1

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="새 배지 축하"
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center overflow-hidden rounded-[24px] bg-ink/40 px-8 backdrop-blur-[2px]"
    >
      <div
        key={`card-${index}`}
        className="relative w-full rounded-[28px] bg-surface px-6 pb-6 pt-8 text-center shadow-float"
      >
        <div className="relative mx-auto mb-4 flex h-24 w-24 items-center justify-center">
          <span
            aria-hidden
            className="absolute inset-0 animate-badge-ring rounded-full bg-clay-light motion-reduce:hidden"
          />
          <span className="relative flex h-24 w-24 animate-badge-pop items-center justify-center rounded-full bg-cream-100 text-[52px] leading-none shadow-card motion-reduce:animate-none">
            {badge.emoji}
          </span>
        </div>
        <p className="text-xs font-semibold text-clay-dark">새 배지를 받았어요!</p>
        <p className="mt-1 text-xl font-bold">{badge.label}</p>
        <p className="mt-1.5 text-[13px] text-ink-soft">{badge.description}</p>

        <button
          onClick={() => (isLast ? onClose() : setIndex(index + 1))}
          className="btn-primary mt-6"
          autoFocus
        >
          {isLast ? '좋아요!' : `다음 배지 (${index + 2}/${badges.length})`}
        </button>
      </div>

      {/* 카드 위로 지나가게 카드 뒤에 둔다. key 로 배지가 바뀔 때마다 다시 */}
      <Confetti key={`c-${index}`} />
    </div>
  )
}

export default BadgeCelebration
