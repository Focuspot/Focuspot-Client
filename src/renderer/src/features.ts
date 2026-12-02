/**
 * 기능 켜고 끄기
 *
 * multiplayer: 친구와 같이하기. 서버(방 생성·실시간 동기화) 연동 전까지는 꺼 둔다.
 *   꺼져 있으면 시작 화면 버튼이 "준비 중"으로 보이고, 방 화면(#/room)으로도 들어갈 수 없다.
 *   서버 연동이 끝나면 true 로 바꾸면 된다.
 */
export const FEATURES = {
  multiplayer: false
} as const
