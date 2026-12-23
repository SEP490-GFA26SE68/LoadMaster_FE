import { alongPoint, boxFacePoints, projectAlong, roofOutline, shellFacePoints, type IsoSize, type Projector } from '@/lib/isometric'

/**
 * Hình học xe của sân khấu chạy tối ưu: nhìn từ phía sau, chếch bên hông, để chiều dài thùng nằm ngang màn và khoảng đã dùng dễ đọc.
 * Trục theo `lib/isometric` (x = 0 là vách trước, x lớn là cửa sau; mét). Cabin, khung gầm, bánh là minh hoạ; lòng thùng đúng tỉ lệ. Thuần.
 */
export const RUN_VIEW = [0.55, 0.5, 1] as const
/** Bề ngang khung nhìn theo đơn vị SVG: mọi cỡ xe ra cùng độ dày nét. */
const VIEW_WIDTH = 560
const PAD = 6

export type Offset = { readonly x: number; readonly y: number }
export type Wheel = { readonly matrix: string; readonly radius: number }

export type RunView = {
  readonly viewBox: string
  readonly project: Projector
  /** Độ dời trên hình của một đoạn dời trong thùng (mét). */
  shift: (x: number, y: number, z: number) => Offset
  /** Như `shift`, chỉ dọc thùng. */
  along: (metres: number) => Offset
  readonly cab: { readonly side: string; readonly top: string; readonly window: string; readonly door: string }
  readonly wheels: readonly Wheel[]
  readonly chassis: string
  readonly deck: { readonly left: string; readonly right: string }
  readonly shell: ReturnType<typeof shellFacePoints>
  readonly roof: string
  /** Trụ gần người nhìn ở hai đầu thùng. */
  readonly posts: string
  /** Vạch từng mét ở mép sàn gần. */
  readonly ticks: string
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export function runView(size: IsoSize): RunView {
  const { length: L, width: W, height: H } = size
  const cabLength = clamp(L * 0.24, 0.95, 1.9)
  const cabFront = -(cabLength + 0.1)
  const cabTop = clamp(H * 0.8, 0.9, 2.1)
  const radius = clamp(W * 0.2, 0.28, 0.5)
  const axle = -(radius * 1.05)
  const corners = [cabFront, L + 0.1].flatMap((x) => [0, W].flatMap((y) => [axle - radius, H].map((z) => alongPoint(RUN_VIEW, x, y, z))))
  // Góc cao nhất của cabin thấp hơn nóc thùng, nên khung nhìn bớt được phần trời trống phía trên cabin.
  const roofLine = [alongPoint(RUN_VIEW, 0, 0, H), alongPoint(RUN_VIEW, cabFront, 0, cabTop)]
  const left = Math.min(...corners.map(([px]) => px))
  const right = Math.max(...corners.map(([px]) => px))
  const top = Math.min(...roofLine.map(([, py]) => py))
  const bottom = Math.max(...corners.map(([, py]) => py))
  const scale = (VIEW_WIDTH - PAD * 2) / (right - left)
  const project = projectAlong(RUN_VIEW, scale, PAD - left * scale, PAD - top * scale)
  const shift = (x: number, y: number, z: number): Offset => {
    const [px, py] = alongPoint(RUN_VIEW, x, y, z)
    return { x: px * scale, y: py * scale }
  }

  const cab = boxFacePoints({ x: cabFront, y: 0.03, z: -0.3, length: cabLength, width: W - 0.06, height: cabTop + 0.3 }, project)
  const side = W - 0.03
  const quad = (x1: number, x2: number, z1: number, z2: number, lean = 0) =>
    [project(x1, side, z1), project(x2, side, z1), project(x2, side, z2), project(x1 + lean, side, z2)].join(' ')
  const windowLow = cabTop * 0.52
  const rears = L >= 8.5 ? [L * 0.7, L * 0.7 + radius * 2.4] : [L * 0.74]
  const circle = (x: number): Wheel => {
    const [ax, ay] = alongPoint(RUN_VIEW, 1, 0, 0)
    const [bx, by] = alongPoint(RUN_VIEW, 0, 0, 1)
    const [cx, cy] = project(x, W, axle).split(',')
    return { matrix: `matrix(${[ax, ay, bx, by].map((value) => value.toFixed(4)).join(' ')} ${cx} ${cy})`, radius: radius * scale }
  }
  const deck = boxFacePoints({ x: 0, y: 0, z: -0.12, length: L, width: W, height: 0.12 }, project)
  return {
    viewBox: `0 0 ${VIEW_WIDTH} ${((bottom - top) * scale + PAD * 2).toFixed(1)}`,
    project,
    shift,
    along: (metres) => shift(metres, 0, 0),
    cab: {
      side: cab.left,
      top: cab.top,
      window: quad(cabFront + cabLength * 0.14, cabFront + cabLength * 0.72, windowLow, cabTop * 0.88, cabLength * 0.1),
      door: quad(cabFront + cabLength * 0.12, cabFront + cabLength * 0.74, 0, cabTop * 0.92, cabLength * 0.12),
    },
    wheels: [cabFront + cabLength * 0.42, ...rears].map(circle),
    chassis: boxFacePoints({ x: cabFront + cabLength * 0.5, y: W - 0.5, z: axle * 0.7, length: L - cabFront - cabLength * 0.5 - 0.15, width: 0.42, height: 0.18 }, project).left,
    deck: { left: deck.left, right: deck.right },
    shell: shellFacePoints(size, project),
    roof: roofOutline(size, project),
    posts: `M${project(0, W, 0)}L${project(0, W, H)}M${project(L, W, 0)}L${project(L, W, H)}M${project(L, 0, 0)}L${project(L, 0, H)}`,
    ticks: Array.from({ length: Math.floor(L) }, (_, index) => `M${project(index + 1, W, 0)}L${project(index + 1, W, -0.1)}`).join(''),
  }
}

/** Mặt cắt ngang của thùng tại `x`: vệt sáng quét và vạch chiều dài đã dùng. */
export function crossSection({ width: W, height: H }: IsoSize, x: number, project: Projector): string {
  return [project(x, 0, 0), project(x, W, 0), project(x, W, H), project(x, 0, H)].join(' ')
}
