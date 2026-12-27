/**
 * Chỗ đặt của nhãn neo trên khung 3D (thuần, đơn vị px màn hình). Nhãn đứng ở chỗ mong muốn; vướng nhãn khác hay vướng chính kiện nó
 * chỉ vào thì dời sang chỗ trống gần nhất. Hình chữ nhật tính theo **tâm**.
 */
export type ScreenPoint = { x: number; y: number }
export type ScreenRect = ScreenPoint & { width: number; height: number }

/** Nhãn cách mép khung. */
const EDGE_PX = 12
/** Khe giữa hai nhãn, và giữa nhãn với kiện. */
const GAP_PX = 6
/** Đang đứng yên ở một chỗ trống thì chỉ đổi khi chỗ mới gần hơn chừng này — camera nhích nhẹ không làm nhãn nhảy qua lại. */
const STAY_PX = 28
/** Kiện chiếm quá phần này của khung (camera áp sát) thì không còn chỗ nào "ngoài kiện" để dời tới. */
const SUBJECT_MAX_SHARE = 0.25

type Placement = {
  anchor: ScreenPoint
  offset: [number, number]
  size: { width: number; height: number }
  frame: { width: number; height: number }
  /** Các nhãn đã đặt trước. */
  avoid: readonly ScreenRect[]
  /** Hình chiếu của kiện mà nhãn chỉ vào. */
  subject?: ScreenRect | null
  /** Chỗ của khung hình trước. */
  previous?: ScreenPoint | null
}

const clamp = (value: number, half: number, length: number) => {
  const inside = Math.min(half, length / 2 - EDGE_PX)
  return Math.max(inside + EDGE_PX, Math.min(length - inside - EDGE_PX, value))
}

function overlap(a: ScreenRect, b: ScreenRect) {
  const x = (a.width + b.width) / 2 - Math.abs(a.x - b.x), y = (a.height + b.height) / 2 - Math.abs(a.y - b.y)
  return x > 0 && y > 0 ? x * y : 0
}

export function placeCallout({ anchor, offset, size, frame, avoid, subject, previous }: Placement): ScreenPoint {
  const inFrame = (point: ScreenPoint) => ({ x: clamp(point.x, size.width / 2, frame.width), y: clamp(point.y, size.height / 2, frame.height) })
  const wanted = inFrame({ x: anchor.x + offset[0], y: anchor.y + offset[1] })
  const blockers = subject && subject.width * subject.height <= frame.width * frame.height * SUBJECT_MAX_SHARE ? [...avoid, subject] : avoid
  const blocked = (point: ScreenPoint) => blockers.reduce((sum, rect) => sum + overlap({ ...point, ...size }, rect), 0)
  if (blocked(wanted) === 0) return wanted

  const distance = (point: ScreenPoint) => Math.hypot(point.x - wanted.x, point.y - wanted.y)
  // Chỗ trống gần nhất luôn nằm sát cạnh của một vật cản theo trục X, và (hoặc) của một vật cản theo trục Y
  const xs = [wanted.x], ys = [wanted.y]
  for (const rect of blockers) {
    const dx = (rect.width + size.width) / 2 + GAP_PX, dy = (rect.height + size.height) / 2 + GAP_PX
    xs.push(rect.x - dx, rect.x + dx)
    ys.push(rect.y - dy, rect.y + dy)
  }
  let best = wanted, bestBlocked = Infinity
  for (const y of ys) for (const x of xs) {
    const point = inFrame({ x, y }), area = blocked(point)
    if (area < bestBlocked || (area === bestBlocked && distance(point) < distance(best))) { best = point; bestBlocked = area }
  }
  if (!previous) return best
  const stay = inFrame(previous)
  return blocked(stay) <= bestBlocked && distance(stay) <= distance(best) + STAY_PX ? stay : best
}

/** Đầu kia của đường dẫn (tính từ điểm neo): mép nhãn quay về phía điểm neo. */
export function leaderEnd(dx: number, dy: number, halfWidth: number, halfHeight: number): [number, number] {
  if (Math.abs(dy) <= halfHeight && Math.abs(dx) > halfWidth) return [dx - Math.sign(dx) * halfWidth, dy]
  return [dx, dy + (dy < 0 ? halfHeight : -halfHeight)]
}
