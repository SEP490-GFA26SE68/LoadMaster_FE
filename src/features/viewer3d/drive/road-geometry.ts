/**
 * Con đường của "Chạy giả định", thuần. Xe đứng yên trong cảnh, đường chạy lùi về phía đuôi xe: chuyển động chỉ là hai số — quãng đã đi
 * và độ cong — đưa thẳng vào shader (`road-shader.ts` dùng đúng công thức ở đây), không vật nào của cảnh phải dời. Mét; `s` là quãng tính
 * từ giữa hai cầu xe, dương ở phía trước; `lateral` dương về phía +z (bên trái xe). Đường là một cung tròn tiếp xúc với xe.
 */
export const ROAD = { behind: 54, ahead: 66 } as const
export const ROAD_LENGTH = ROAD.behind + ROAD.ahead

/** Xe chạy làn bên phải của đường hai làn: tim làn trùng tim xe, làn ngược chiều ở bên trái. */
export const LANE_HALF = 1.85
export const SHOULDER = 0.75
export const ROAD_EDGE = { right: -(LANE_HALF + SHOULDER), left: LANE_HALF * 3 + SHOULDER } as const

/** Dưới độ cong này coi như thẳng: chia cho số quá nhỏ làm mất chữ số có nghĩa ở shader. */
export const STRAIGHT_BEND = 1e-4

export type RoadPoint = { x: number; z: number; heading: number }

export function roadPoint(s: number, lateral: number, bend: number): RoadPoint {
  const heading = bend * s
  const straight = Math.abs(bend) < STRAIGHT_BEND
  const x = straight ? -s : -Math.sin(heading) / bend
  const z = straight ? (bend * s * s) / 2 : (1 - Math.cos(heading)) / bend
  return { x: x + lateral * Math.sin(heading), z: z + lateral * Math.cos(heading), heading }
}

/** Vật đứng ở mốc `anchor` của con đường còn cách xe bao xa; hết tầm phía sau thì quay lên phía trước. */
export function aheadOf(anchor: number, travelM: number): number {
  const turn = (anchor - travelM + ROAD.behind) % ROAD_LENGTH
  return (turn < 0 ? turn + ROAD_LENGTH : turn) - ROAD.behind
}

/** Tầm nhìn: rõ quanh xe, tan vào nền trước khi tới chỗ vật quay vòng. */
export const FADE = { from: 24, to: 50 } as const

export function roadFade(s: number): number {
  const t = Math.min(1, Math.max(0, (Math.abs(s) - FADE.from) / (FADE.to - FADE.from)))
  return 1 - t * t * (3 - 2 * t)
}

/** Lề đất hai bên, và chỗ chia ngang của dải: dày ở mặt đường để vạch kẻ không gãy khúc khi dải uốn cong. */
const LATERALS = [-24, -8, ROAD_EDGE.right, 0, ROAD_EDGE.left, 13, 24]
const SEGMENTS = 72

/** Lưới của mặt đường: `position` là (s, 0, lateral), shader uốn thành cung. */
export function roadStrip(): { position: number[]; index: number[] } {
  const position: number[] = [], index: number[] = []
  const across = LATERALS.length
  for (let i = 0; i <= SEGMENTS; i += 1) {
    const s = -ROAD.behind + (ROAD_LENGTH * i) / SEGMENTS
    for (const lateral of LATERALS) position.push(s, 0, lateral)
  }
  for (let i = 0; i < SEGMENTS; i += 1) {
    for (let j = 0; j < across - 1; j += 1) {
      const a = i * across + j, b = a + across
      // Mặt hướng lên: s tăng là x giảm, nên thứ tự đỉnh ngược với lưới (x, z) thường gặp
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  return { position, index }
}
