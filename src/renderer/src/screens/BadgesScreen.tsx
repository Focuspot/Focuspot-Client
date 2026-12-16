import { useNavigate } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'
import DraggableLayout from '../components/DraggableLayout'
import BackButton from '../components/BackButton'
import { BADGES } from '../badges'

/** 'YYYY-MM-DD' → '12월 16일' */
function formatEarnedOn(key: string): string {
  const [, m, d] = key.split('-').map(Number)
  return `${m}월 ${d}일`
}

function BadgesScreen(): React.JSX.Element {
  const navigate = useNavigate()
  const badges = useAppStore((state) => state.badges)
  const earnedCount = BADGES.filter((b) => b.id in badges).length

  return (
    <DraggableLayout className="px-7 pb-7">
      <div className="mb-5 flex items-center gap-3">
        <BackButton onClick={() => navigate(-1)} />
        <div>
          <p className="text-base font-bold leading-tight">내 배지</p>
          <p className="text-xs text-ink-muted">
            {earnedCount} / {BADGES.length} 모았어요
          </p>
        </div>
      </div>

      <ul className="-mx-1 grid flex-1 auto-rows-min grid-cols-3 gap-2.5 overflow-y-auto px-1 pb-2">
        {BADGES.map((b) => {
          const earnedOn = badges[b.id]
          const earned = earnedOn !== undefined
          return (
            <li
              key={b.id}
              data-earned={earned}
              title={b.description}
              className={`flex flex-col items-center rounded-2xl px-2 py-3 text-center ${
                earned ? 'bg-surface shadow-card' : 'border border-dashed border-cream-300'
              }`}
            >
              <span
                aria-hidden
                className={`text-[28px] leading-none ${earned ? '' : 'opacity-30 grayscale'}`}
              >
                {b.emoji}
              </span>
              <p className={`mt-2 text-xs font-bold ${earned ? 'text-ink' : 'text-ink-muted'}`}>
                {b.label}
              </p>
              <p className="mt-1 text-[10px] leading-snug text-ink-muted">
                {earned ? formatEarnedOn(earnedOn) : b.description}
              </p>
            </li>
          )
        })}
      </ul>
    </DraggableLayout>
  )
}

export default BadgesScreen
