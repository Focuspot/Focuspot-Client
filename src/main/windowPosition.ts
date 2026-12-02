/**
 * 창 위치 계산 (Electron 에 의존하지 않아 단위 테스트 가능)
 */
export type Point = { x: number; y: number }
export type Size = { width: number; height: number }
export type Area = { x: number; y: number; width: number; height: number }

/** 창 가운데가 연결된 모니터(작업 영역) 중 하나 안에 있는지 */
export function isPositionVisible(pos: Point, size: Size, areas: Area[]): boolean {
  const cx = pos.x + size.width / 2
  const cy = pos.y + size.height / 2
  return areas.some((a) => cx >= a.x && cx <= a.x + a.width && cy >= a.y && cy <= a.y + a.height)
}

/** 오버레이는 오른쪽 위, 기본 창은 화면 가운데 */
export function defaultPositionIn(area: Area, size: Size, overlay: boolean): Point {
  if (overlay) return { x: area.x + area.width - size.width - 24, y: area.y + 24 }
  return {
    x: Math.round(area.x + (area.width - size.width) / 2),
    y: Math.round(area.y + (area.height - size.height) / 2)
  }
}
