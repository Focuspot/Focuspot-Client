import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAppStore } from '../store/useAppStore'
import DraggableLayout from '../components/DraggableLayout'
import BackButton from '../components/BackButton'
import { formatDuration } from '../characters'
import { buildRecap, hourLabel, periodLabel } from '../recap'

/** 새 달·새해 첫 실행 때 띄운 경우: 다음에 볼 돌아보기 */
interface RecapLocationState {
  queue?: string[]
}

function formatDay(key: string): string {
  const [, m, d] = key.split('-').map(Number)
  return `${m}월 ${d}일`
}

function Tile({ label, value }: { label: string; value: string | null }): React.JSX.Element {
  return (
    <div className="rounded-2xl bg-cream-100 px-3 py-2.5">
      <p className="text-[11px] text-ink-muted">{label}</p>
      {value ? (
        <p className="mt-0.5 text-sm font-bold">{value}</p>
      ) : (
        <p className="mt-0.5 text-sm font-semibold text-ink-muted">기록 중</p>
      )}
    </div>
  )
}

function RecapScreen(): React.JSX.Element {
  const navigate = useNavigate()
  const { period = '' } = useParams()
  const queue = (useLocation().state as RecapLocationState | null)?.queue
  const fromLaunch = queue !== undefined
  const dailySeconds = useAppStore((state) => state.dailySeconds)
  const sessions = useAppStore((state) => state.sessions)
  const badges = useAppStore((state) => state.badges)

  // 잘못된 주소면 보관함으로
  if (!/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(period)) return <Navigate to="/recaps" replace />

  const recap = buildRecap(period, dailySeconds, sessions, badges)
  const isMonth = recap.kind === 'month'
  const unit = isMonth ? `${Number(period.slice(5))}월` : `${period}년`
  const barMax = Math.max(...recap.bars.map((b) => b.seconds), 1)
  const bestBar = recap.bars.reduce(
    (best, b, i) => (b.seconds > recap.bars[best].seconds ? i : best),
    0
  )
  const title = isMonth ? `${Number(period.slice(5))}월 돌아보기` : `${period}년 돌아보기`

  const next = queue?.[0]
  const goNext = (): void => {
    if (next) navigate(`/recap/${next}`, { state: { queue: queue.slice(1) } })
    else navigate('/')
  }

  return (
    <DraggableLayout className="px-7 pb-6">
      <div className="mb-4 flex items-center gap-3">
        <BackButton onClick={() => (fromLaunch ? navigate('/') : navigate(-1))} />
        <div>
          <p className="text-base font-bold leading-tight">{title}</p>
          <p className="text-xs text-ink-muted">
            {isMonth ? `${period.slice(0, 4)}년 · ` : ''}
            {recap.activeDays}일 집중했어요
          </p>
        </div>
      </div>

      <div className="-mx-1 flex-1 overflow-y-auto px-1 pb-2">
        <div className="rounded-[24px] bg-surface px-5 pb-4 pt-5 shadow-card">
          <p className="text-xs font-medium text-ink-muted">{unit} 총 집중</p>
          <p className="mt-1 text-[28px] font-bold leading-none text-clay-dark">
            {formatDuration(recap.totalSeconds)}
          </p>
          {recap.sessionCount > 0 && (
            <p className="mt-2 text-xs text-ink-soft">
              집중 {recap.sessionCount}번 · 쉰 시간 {formatDuration(recap.restSeconds ?? 0)}
            </p>
          )}

          {/* 글자는 막대 아래에 겹쳐 띄워 막대 폭·바닥에 영향을 주지 않게 한다 */}
          <div
            className={`mb-4 mt-4 flex h-16 items-end justify-between ${isMonth ? 'gap-[2px]' : 'gap-1.5'}`}
          >
            {recap.bars.map((b, i) => (
              <div key={i} className="relative flex h-full min-w-0 flex-1 flex-col justify-end">
                <div
                  title={`${isMonth ? `${b.label}일` : b.label} · ${formatDuration(b.seconds)}`}
                  className={`w-full rounded-t-[4px] ${
                    b.seconds > 0 && i === bestBar ? 'bg-clay' : 'bg-sage/60'
                  }`}
                  style={{
                    height: `${b.seconds > 0 ? Math.max(4, (b.seconds / barMax) * 60) : 2}px`
                  }}
                />
                {/* 월간은 1·10·20·30일만 */}
                {(!isMonth || i === 0 || (i + 1) % 10 === 0) && (
                  <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap text-[10px] leading-none text-ink-muted">
                    {b.label}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Tile
            label="가장 많이 한 날"
            value={
              recap.bestDay
                ? `${formatDay(recap.bestDay.key)} · ${formatDuration(recap.bestDay.seconds)}`
                : null
            }
          />
          <Tile
            label="가장 긴 집중"
            value={recap.longestSession !== null ? formatDuration(recap.longestSession) : null}
          />
          <Tile
            label="최장 연속"
            value={recap.longestStreak > 0 ? `${recap.longestStreak}일 🔥` : null}
          />
          <Tile
            label="주로 집중한 시간"
            value={recap.peakHour !== null ? `${hourLabel(recap.peakHour)}형` : null}
          />
        </div>

        {recap.sessionCount === 0 && recap.totalSeconds > 0 && (
          <p className="mt-2 text-center text-[11px] text-ink-muted">
            가장 긴 집중·시간대는 이번 업데이트 뒤 집중부터 기록돼요
          </p>
        )}

        {recap.badges.length > 0 && (
          <div className="mt-3 rounded-2xl bg-surface px-4 py-3 shadow-card">
            <p className="text-[11px] text-ink-muted">{unit}에 받은 배지</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {recap.badges.map((b) => (
                <span
                  key={b.id}
                  className="rounded-full bg-cream-100 px-2.5 py-1 text-xs font-semibold"
                >
                  {b.emoji} {b.label}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {fromLaunch && (
        <button onClick={goNext} className="btn-primary mt-3">
          {next ? `${periodLabel(next)} 한 해 돌아보기 →` : '확인'}
        </button>
      )}
    </DraggableLayout>
  )
}

export default RecapScreen
