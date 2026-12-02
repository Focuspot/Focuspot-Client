import { Component, ErrorInfo, ReactNode } from 'react'
import logo from '../assets/focuspot-icon.svg'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * 화면(React)에서 예상하지 못한 오류가 나면 하얀 화면 대신 안내 화면을 보여준다.
 * 투명 창이라 오류로 화면이 비면 앱이 사라진 것처럼 보이기 때문.
 * (스토어·라우터에 의존하지 않도록 만들어, 그쪽이 문제여도 이 화면은 뜬다)
 */
class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[focusPot] 화면 오류', error, info.componentStack)
    // 작은 오버레이 창에서 오류가 나면 안내를 읽을 수 있게 기본 크기로
    try {
      window.focuspot?.exitOverlay()
    } catch {
      // ignore
    }
  }

  private restart = (): void => {
    // 시작 화면에서 새로 시작 — 진행 중이던 집중 세션은 다음 실행처럼 복구되어 기록됨
    window.location.hash = '#/'
    window.location.reload()
  }

  private quit = (): void => {
    try {
      window.focuspot?.quit()
    } catch {
      window.close()
    }
  }

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children
    const duringFocus = window.location.hash.startsWith('#/overlay')

    return (
      <div className="flex h-screen flex-col overflow-hidden rounded-[24px] border border-cream-300 bg-cream-50 text-ink select-none">
        <div className="drag flex h-7 w-full shrink-0 items-center justify-center">
          <div className="h-1 w-10 rounded-full bg-ink/10" />
        </div>

        <div className="no-drag flex flex-1 flex-col px-8 pb-6">
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <img
              src={logo}
              alt=""
              width={96}
              height={96}
              className="mb-5 opacity-90 grayscale-[30%]"
            />
            <p className="text-lg font-bold">앗, 문제가 생겼어요</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
              화면을 그리는 중에 예상하지 못한 오류가 났어요.
              <br />
              다시 시작하면 대부분 해결돼요.
            </p>
            {duringFocus && (
              <p className="mt-3 rounded-full bg-sage-light px-3 py-1 text-[11px] font-medium text-sage-dark">
                진행 중이던 집중 시간은 저장돼 있어요
              </p>
            )}

            <details className="mt-5 w-full rounded-2xl bg-cream-100 px-4 py-2.5 text-left text-[11px] text-ink-muted">
              <summary className="cursor-pointer font-semibold text-ink-soft">
                오류 내용 보기
              </summary>
              <pre className="mt-2 max-h-24 overflow-auto break-all whitespace-pre-wrap select-text">
                {error.name}: {error.message}
              </pre>
            </details>
          </div>

          <div className="flex flex-col gap-3">
            <button onClick={this.restart} className="btn-primary">
              다시 시작
            </button>
            <button onClick={this.quit} className="btn-ghost">
              앱 종료
            </button>
          </div>
        </div>
      </div>
    )
  }
}

export default ErrorBoundary
