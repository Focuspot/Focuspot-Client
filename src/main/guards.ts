/**
 * 앱 화면 외 접근을 막는 판단 함수 (Electron 에 의존하지 않아 단위 테스트 가능)
 */

/** url 이 focusPot 자체 화면인지. 개발 모드는 개발 서버 주소(origin), 배포는 index.html 파일 */
export function matchesAppUrl(url: string, target: { devUrl?: string; appPage: string }): boolean {
  try {
    if (target.devUrl) return new URL(url).origin === new URL(target.devUrl).origin
    return url === target.appPage || url.startsWith(`${target.appPage}#`)
  } catch {
    return false
  }
}

/** 기본 브라우저로 열어도 되는 외부 링크인지 (https 만 허용) */
export function isSafeExternalUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}
