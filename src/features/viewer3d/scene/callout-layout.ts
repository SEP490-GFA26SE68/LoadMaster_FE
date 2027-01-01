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

/** Phần nhãn (tâm `x`, `y`) đè lên các vật cản. Chạy hàng trăm lần mỗi khung hình khi nhãn phải tìm chỗ nên không tạo object nào. */
function covered(x: number, y: number, size: Placement['size'], blockers: readonly ScreenRect[]) {
  let area = 0
  for (const rect of blockers) {
    const dx = (size.width + rect.width) / 2 - Math.abs(x - rect.x)
    if (dx <= 0) continue
    const dy = (size.height + rect.height) / 2 - Math.abs(y - rect.y)
    if (dy > 0) area += dx * dy
  }
  return area
}

export function placeCallout({ anchor, offset, size, frame, avoid, subject, previous }: Placement): ScreenPoint {
  const insideX = (x: number) => clamp(x, size.width / 2, frame.width), insideY = (y: number) => clamp(y, size.height / 2, frame.height)
  const wantedX = insideX(anchor.x + offset[0]), wantedY = insideY(anchor.y + offset[1])
  const blockers = subject && subject.width * subject.height <= frame.width * frame.height * SUBJECT_MAX_SHARE ? [...avoid, subject] : avoid
  if (covered(wantedX, wantedY, size, blockers) === 0) return { x: wantedX, y: wantedY }

  // Chỗ trống gần nhất luôn nằm sát cạnh của một vật cản theo trục X, và (hoặc) của một vật cản theo trục Y
  const xs = [wantedX], ys = [wantedY]
  for (const rect of blockers) {
    const dx = (rect.width + size.width) / 2 + GAP_PX, dy = (rect.height + size.height) / 2 + GAP_PX
    xs.push(insideX(rect.x - dx), insideX(rect.x + dx))
    ys.push(insideY(rect.y - dy), insideY(rect.y + dy))
  }
  let bestX = wantedX, bestY = wantedY, bestCovered = Infinity, bestDistance = 0
  for (const y of ys) for (const x of xs) {
    const area = covered(x, y, size, blockers)
    if (area > bestCovered) continue
    const distance = Math.hypot(x - wantedX, y - wantedY)
    if (area < bestCovered || distance < bestDistance) { bestX = x; bestY = y; bestCovered = area; bestDistance = distance }
  }
  if (previous) {
    const stayX = insideX(previous.x), stayY = insideY(previous.y)
    if (Math.hypot(stayX - wantedX, stayY - wantedY) <= bestDistance + STAY_PX && covered(stayX, stayY, size, blockers) <= bestCovered) return { x: stayX, y: stayY }
  }
  return { x: bestX, y: bestY }
}

/** Đầu kia của đường dẫn (tính từ điểm neo): mép nhãn quay về phía điểm neo. */
export function leaderEnd(dx: number, dy: number, halfWidth: number, halfHeight: number): [number, number] {
  if (Math.abs(dy) <= halfHeight && Math.abs(dx) > halfWidth) return [dx - Math.sign(dx) * halfWidth, dy]
  return [dx, dy + (dy < 0 ? halfHeight : -halfHeight)]
}
