import { useEffect } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import StartScreen from './screens/StartScreen'
import RoomScreen from './screens/RoomScreen'
import ProfileSetup from './screens/ProfileSetup'
import OverlayMain from './screens/OverlayMain'
import ResultScreen from '@renderer/screens/ResultScreen'
import BadgesScreen from './screens/BadgesScreen'
import RecapScreen from './screens/RecapScreen'
import RecapArchiveScreen from './screens/RecapArchiveScreen'
import { useApplyTheme } from './hooks/useTheme'
import { FEATURES } from './features'
import { useAppStore } from './store/useAppStore'

function CrashTest(): React.JSX.Element {
  throw new Error('오류 화면 확인용 테스트 오류')
}

function App(): React.JSX.Element {
  useApplyTheme()

  // 지난 실행에서 끝내지 못한 집중 세션이 있으면 기록 (앱 시작 시 한 번)
  // 오버레이가 이미 떠 있는 경우(개발 중 새로고침 등)는 그 세션이 이어지므로 건너뜀
  useEffect(() => {
    if (!window.location.hash.startsWith('#/overlay')) {
      window.focuspot.takeSession().then((session) => {
        if (session) useAppStore.getState().recoverSession(session)
      })
    }
  }, [])

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<StartScreen />} />
        {/* 같이하기가 꺼져 있으면 방 화면 대신 시작 화면으로 */}
        <Route
          path="/room"
          element={FEATURES.multiplayer ? <RoomScreen /> : <Navigate to="/" replace />}
        />
        <Route path="/profile" element={<ProfileSetup />} />
        <Route path="/overlay" element={<OverlayMain />} />
        <Route path="/result" element={<ResultScreen />} />
        <Route path="/badges" element={<BadgesScreen />} />
        <Route path="/recaps" element={<RecapArchiveScreen />} />
        <Route path="/recap/:period" element={<RecapScreen />} />
        {/* 개발 모드 전용: 오류 화면 확인용 (배포 앱에는 포함되지 않음) */}
        {import.meta.env.DEV && <Route path="/__crash" element={<CrashTest />} />}
        {/* 없는 주소는 시작 화면으로 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  )
}

export default App
