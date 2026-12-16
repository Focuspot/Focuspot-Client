import { useNavigate } from 'react-router-dom'
import { monthKey, useAppStore } from '../store/useAppStore'
import DraggableLayout from '../components/DraggableLayout'
import BackButton from '../components/BackButton'
import { formatDuration } from '../characters'
import { listPeriods, periodLabel } from '../recap'

function sumOf(daily: Record<string, number>, key: string): number {
  return Object.entries(daily)
    .filter(([d]) => d.startsWith(key))
    .reduce((s, [, sec]) => s + sec, 0)
}

function Row({
  k,
  seconds,
  current,
  onOpen
}: {
  k: string
  seconds: number
  current: boolean
  onOpen: () => void
}): React.JSX.Element {
  return (
    <li>
      <button
        onClick={onOpen}
        className="flex w-full items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-left shadow-card transition hover:bg-cream-100"
      >
        <span className="flex-1 text-sm font-bold">
          {periodLabel(k)}
          {current && (
            <span className="ml-1.5 rounded-full bg-sage-light px-2 py-0.5 text-[10px] font-semibold text-sage-dark">
              진행 중
            </span>
          )}
        </span>
        <span className="text-xs text-ink-soft">{formatDuration(seconds)}</span>
        <span className="text-ink-muted">›</span>
      </button>
    </li>
  )
}

/** 지난 돌아보기 보관함 — 기록이 있는 달·해를 언제든 다시 볼 수 있다 */
function RecapArchiveScreen(): React.JSX.Element {
  const navigate = useNavigate()
  const dailySeconds = useAppStore((state) => state.dailySeconds)
  const { months, years } = listPeriods(dailySeconds)
  const thisMonth = monthKey()
  const thisYear = thisMonth.slice(0, 4)

  return (
    <DraggableLayout className="px-7 pb-7">
      <div className="mb-5 flex items-center gap-3">
        <BackButton onClick={() => navigate(-1)} />
        <div>
          <p className="text-base font-bold leading-tight">돌아보기</p>
          <p className="text-xs text-ink-muted">달마다, 해마다 모아 뒀어요</p>
        </div>
      </div>

      <div className="-mx-1 flex-1 overflow-y-auto px-1 pb-2">
        {months.length === 0 ? (
          <p className="mt-16 text-center text-sm text-ink-muted">
            아직 기록이 없어요.
            <br />
            집중을 끝내면 여기에 쌓여요 🌱
          </p>
        ) : (
          <>
            <p className="label">연간</p>
            <ul className="mb-5 flex flex-col gap-2">
              {years.map((y) => (
                <Row
                  key={y}
                  k={y}
                  seconds={sumOf(dailySeconds, y)}
                  current={y === thisYear}
                  onOpen={() => navigate(`/recap/${y}`)}
                />
              ))}
            </ul>
            <p className="label">월간</p>
            <ul className="flex flex-col gap-2">
              {months.map((m) => (
                <Row
                  key={m}
                  k={m}
                  seconds={sumOf(dailySeconds, m)}
                  current={m === thisMonth}
                  onOpen={() => navigate(`/recap/${m}`)}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </DraggableLayout>
  )
}

export default RecapArchiveScreen
