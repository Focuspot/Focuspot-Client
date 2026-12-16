import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { monthKey, useAppStore } from '../store/useAppStore'
import { pendingRecaps } from '../recap'
import DraggableLayout from '../components/DraggableLayout'
import ExitButton from '../components/ExitButton'
import Logo, { Wordmark } from '../components/Logo'
import ThemeToggle from '../components/ThemeToggle'
import { FEATURES } from '../features'
import { formatDuration } from '../characters'

function StartScreen(): React.JSX.Element {
  const navigate = useNavigate()
  const setMode = useAppStore((state) => state.setMode)
  const recoveredSeconds = useAppStore((state) => state.recoveredSeconds)
  const dismissRecovered = useAppStore((state) => state.dismissRecovered)

  // 새 달·새해 첫 실행: 지난달(·지난해) 돌아보기를 한 번 띄운다
  useEffect(() => {
    const { dailySeconds, recapSeen, markRecapSeen } = useAppStore.getState()
    const now = new Date()
    const pending = pendingRecaps(dailySeconds, recapSeen, now)
    if (pending.length === 0) return
    markRecapSeen({
      month: monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      year: now.getFullYear() - 1
    })
    navigate(`/recap/${pending[0]}`, { state: { queue: pending.slice(1) } })
  }, [navigate])

  const handleSolo = (): void => {
    setMode('solo')
    navigate('/profile')
  }

  const handleMulti = (): void => {
    setMode('multi')
    navigate('/room')
  }

  return (
    <DraggableLayout className="relative px-8 pb-6">
      <button
        onClick={() => navigate('/badges')}
        title="내 배지"
        aria-label="내 배지"
        className="absolute left-5 top-0 flex h-9 w-9 items-center justify-center rounded-full border border-cream-300 bg-surface text-base shadow-card transition hover:scale-105"
      >
        🏅
      </button>
      <button
        onClick={() => navigate('/recaps')}
        title="돌아보기"
        aria-label="돌아보기"
        className="absolute left-16 top-0 flex h-9 w-9 items-center justify-center rounded-full border border-cream-300 bg-surface text-base shadow-card transition hover:scale-105"
      >
        🗓️
      </button>
      <ThemeToggle className="absolute right-5 top-0" />
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="relative mb-5">
          <div className="absolute inset-x-5 bottom-2 h-3 rounded-full bg-cream-300/70 blur-[2px]" />
          <Logo size={120} className="relative animate-bob" />
        </div>
        <Wordmark className="text-[28px] leading-none" />
        <p className="mt-3 text-center text-[13px] leading-relaxed text-ink-soft">
          화분에 물 주듯, 하루의 집중을 키워요
          <br />
          <span className="text-ink-muted">친구들과 함께하는 집중 타이머</span>
        </p>
      </div>

      {recoveredSeconds !== null && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 rounded-2xl bg-sage-light px-4 py-2.5 text-xs text-sage-dark"
        >
          <span className="flex-1">
            앱이 꺼지기 전 집중한 <b>{formatDuration(recoveredSeconds)}</b>
            {formatDuration(recoveredSeconds).endsWith('초') ? '를' : '을'} 기록해 뒀어요 🌱
          </span>
          <button
            onClick={dismissRecovered}
            aria-label="알림 닫기"
            className="rounded-full px-1.5 text-sm leading-none opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <button onClick={handleSolo} className="btn-primary">
          혼자 집중하기
        </button>
        {FEATURES.multiplayer ? (
          <button onClick={handleMulti} className="btn-secondary">
            친구와 같이하기
          </button>
        ) : (
          <div
            role="button"
            aria-disabled="true"
            title="친구와 함께하는 기능은 곧 열려요"
            className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-dashed border-cream-300 py-3 text-sm font-semibold text-ink-muted"
          >
            친구와 같이하기
            <span className="rounded-full bg-cream-200 px-2 py-0.5 text-[10px] font-bold text-ink-soft">
              준비 중
            </span>
          </div>
        )}
        <ExitButton />
      </div>
    </DraggableLayout>
  )
}

export default StartScreen
