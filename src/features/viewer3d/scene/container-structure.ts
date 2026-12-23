/**
 * Hình học thuần của thùng xe (đơn vị scene, hệ góc thùng: x dọc từ vách trước = 0 tới cửa sau = L, y cao từ sàn = 0, z ngang từ
 * vách phải = 0 tới vách trái = W). Không import three: component dựng BufferGeometry từ các mảng này.
 *
 * - `containerShell`: sàn + ba vách trong **một** lưới màu theo đỉnh. Mọi mặt đơn, pháp tuyến hướng vào trong (sàn hướng lên), nên
 *   vách gần camera tự biến mất cùng mọi chi tiết vẽ trên nó. Gân sóng tôn, trụ góc, đà nóc của vách và ray chằng hàng chỉ là màu
 *   đỉnh và pháp tuyến nghiêng trên chính mặt vách — **không nhô** vào lòng thùng, kiện xếp sát vách không xuyên gì.
 * - `containerFrame`: các hộp đặc nằm **ngoài** lòng thùng (gờ hai bên, ngưỡng cửa, trụ góc trước, đà nóc ngang, xà dọc nóc) — một
 *   lưới, nhìn thấy từ mọi phía.
 * - `containerEdges`: 12 cạnh của lòng thùng cho một `LineSegments` — cue định hướng ở mọi tier.
 */

export type Rgb = readonly [number, number, number]
export type ContainerBox = { readonly length: number; readonly width: number; readonly height: number }
export type ShellColors = { readonly floor: Rgb; readonly wall: Rgb; readonly trim: Rgb }
export type ShellGeometry = { readonly positions: Float32Array; readonly normals: Float32Array; readonly colors: Float32Array }
/** Ô chữ nhật trên một mặt: u dọc mặt, v theo chiều cao. */
export type Rect = { readonly u0: number; readonly u1: number; readonly v0: number; readonly v1: number }
export type FrameTone = 'skirt' | 'beam'
export type FramePiece = { readonly min: readonly [number, number, number]; readonly max: readonly [number, number, number]; readonly tone: FrameTone }

/** Bước gân sóng tôn và bề rộng một gân (hai nửa nghiêng ngược nhau). */
export const RIB_PITCH = 0.3
export const RIB_WIDTH = 0.06
/** Nghiêng pháp tuyến của nửa gân (rad) — đủ cho một vệt sáng / tối nhẹ, không thành sọc gắt. */
const RIB_TILT = 0.22
/** Trụ góc vẽ trên vách, đà nóc vẽ ở mép trên vách, ray chằng hàng. */
export const POST_WIDTH = 0.06
export const TOP_BAND = 0.07
export const RAIL_HEIGHT = 0.05
/** Ván sàn chạy dọc thùng. */
export const PLANK_WIDTH = 0.16
/** Gờ thấp hai bên và ngưỡng cửa (như bản trước). */
const SKIRT_HEIGHT = 0.28
const SKIRT_THICKNESS = 0.03
/** Khung ngoài: tiết diện trụ góc / xà dọc nóc, đà nóc ngang và khoảng cách giữa hai đà. */
const FRAME_MEMBER = 0.045
const ROOF_BEAM_WIDTH = 0.032
const ROOF_BEAM_DEPTH = 0.03
export const ROOF_BEAM_PITCH = 1.4

/** Độ cao tâm các ray chằng hàng trên hai vách bên: thùng từ 1,6 m có hai tầng, thấp hơn một tầng. */
export function railHeights(height: number): number[] {
  return height >= 1.6 ? [height * 0.38, height * 0.72] : [height * 0.55]
}

type Band = { readonly from: number; readonly to: number; readonly kind: 'panel' | 'post' | 'ribA' | 'ribB' }

/** Chia một vách theo chiều ngang: trụ góc hai đầu, giữa là các bước gân (tấm phẳng + hai nửa gân). */
export function wallColumns(span: number): Band[] {
  const bands: Band[] = [{ from: 0, to: POST_WIDTH, kind: 'post' }]
  const inner = span - POST_WIDTH * 2
  const pitches = Math.max(1, Math.round(inner / RIB_PITCH))
  const pitch = inner / pitches
  for (let i = 0; i < pitches; i++) {
    const start = POST_WIDTH + i * pitch
    const ribStart = start + (pitch - RIB_WIDTH) / 2
    bands.push({ from: start, to: ribStart, kind: 'panel' })
    bands.push({ from: ribStart, to: ribStart + RIB_WIDTH / 2, kind: 'ribA' })
    bands.push({ from: ribStart + RIB_WIDTH / 2, to: ribStart + RIB_WIDTH, kind: 'ribB' })
    bands.push({ from: ribStart + RIB_WIDTH, to: start + pitch, kind: 'panel' })
  }
  bands.push({ from: span - POST_WIDTH, to: span, kind: 'post' })
  return bands
}

type Row = { readonly from: number; readonly to: number; readonly kind: 'panel' | 'rail' | 'top' }

/** Chia một vách theo chiều cao: tấm, ray chằng hàng (chỉ vách bên), đà nóc ở mép trên. */
export function wallRows(height: number, rails: boolean): Row[] {
  const rows: Row[] = []
  let y = 0
  for (const center of rails ? railHeights(height) : []) {
    const from = center - RAIL_HEIGHT / 2
    rows.push({ from: y, to: from, kind: 'panel' }, { from, to: from + RAIL_HEIGHT, kind: 'rail' })
    y = from + RAIL_HEIGHT
  }
  rows.push({ from: y, to: height - TOP_BAND, kind: 'panel' }, { from: height - TOP_BAND, to: height, kind: 'top' })
  return rows
}

export const scale = ([r, g, b]: Rgb, k: number): Rgb => [r * k, g * k, b * k]

/** Mặt phẳng của một vách: điểm gốc, trục ngang (u), trục cao (v), pháp tuyến vào trong. */
export type Face = { origin: Rgb; u: Rgb; v: Rgb; normal: Rgb }

export class QuadWriter {
  readonly positions: number[] = []
  readonly normals: number[] = []
  readonly colors: number[] = []
  /** Một ô chữ nhật [u0,u1]×[v0,v1] trên mặt `face`, hai tam giác quay mặt theo `normal` của mặt (pháp tuyến đỉnh có thể nghiêng). */
  quad(face: Face, u0: number, u1: number, v0: number, v1: number, color: Rgb, normal: Rgb = face.normal) {
    if (u1 - u0 <= 1e-6 || v1 - v0 <= 1e-6) return
    const at = (u: number, v: number) => [0, 1, 2].map((i) => face.origin[i]! + face.u[i]! * u + face.v[i]! * v)
    const a = at(u0, v0), b = at(u1, v0), c = at(u1, v1), d = at(u0, v1)
    // Thứ tự đỉnh ngược chiều kim đồng hồ nhìn từ phía pháp tuyến: (u × v) cùng chiều normal thì a-b-c, không thì đảo
    const cross = [face.u[1]! * face.v[2]! - face.u[2]! * face.v[1]!, face.u[2]! * face.v[0]! - face.u[0]! * face.v[2]!, face.u[0]! * face.v[1]! - face.u[1]! * face.v[0]!]
    const front = cross[0]! * face.normal[0] + cross[1]! * face.normal[1] + cross[2]! * face.normal[2] > 0
    const order = front ? [a, b, c, a, c, d] : [a, c, b, a, d, c]
    for (const p of order) { this.positions.push(...p); this.normals.push(...normal); this.colors.push(...color) }
  }
}

function tilted(face: Face, sign: 1 | -1): Rgb {
  const c = Math.cos(RIB_TILT), s = Math.sin(RIB_TILT) * sign
  const n = (i: number) => face.normal[i]! * c + face.u[i]! * s
  return [n(0), n(1), n(2)]
}

/** Năm mặt trong của lòng thùng: pháp tuyến hướng vào trong, sàn hướng lên, nóc hướng xuống. */
export function boxFaces(W: number, H: number) {
  return {
    floor: { origin: [0, 0, 0], u: [0, 0, 1], v: [1, 0, 0], normal: [0, 1, 0] },
    front: { origin: [0, 0, 0], u: [0, 0, 1], v: [0, 1, 0], normal: [1, 0, 0] },
    left: { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, 1] },
    right: { origin: [0, 0, W], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, -1] },
    roof: { origin: [0, H, 0], u: [0, 0, 1], v: [1, 0, 0], normal: [0, -1, 0] },
  } satisfies Record<string, Face>
}

/** Phần của `cell` nằm ngoài `hole`: tối đa bốn ô rời nhau. */
export function outside(cell: Rect, hole: Rect | null): Rect[] {
  if (!hole || hole.u0 >= cell.u1 || hole.u1 <= cell.u0 || hole.v0 >= cell.v1 || hole.v1 <= cell.v0) return [cell]
  const v0 = Math.max(cell.v0, hole.v0), v1 = Math.min(cell.v1, hole.v1)
  const around = [{ ...cell, v1: v0 }, { ...cell, v0: v1 }, { ...cell, u1: hole.u0, v0, v1 }, { ...cell, u0: hole.u1, v0, v1 }]
  return around.filter((r) => r.u1 - r.u0 > 1e-6 && r.v1 - r.v0 > 1e-6)
}

function writeWall(out: QuadWriter, face: Face, span: number, height: number, colors: ShellColors, rails: boolean, hole: Rect | null = null) {
  const rows = wallRows(height, rails)
  for (const column of wallColumns(span)) {
    for (const row of rows) {
      const trim = column.kind === 'post' || row.kind !== 'panel'
      const rib = column.kind === 'ribA' || column.kind === 'ribB'
      const color = trim ? (row.kind === 'rail' ? colors.trim : scale(colors.trim, 0.9)) : rib ? scale(colors.wall, 1.07) : colors.wall
      const normal = rib && !trim ? tilted(face, column.kind === 'ribA' ? -1 : 1) : face.normal
      const cell = { u0: column.from, u1: column.to, v0: row.from, v1: row.to }
      for (const part of outside(cell, hole)) out.quad(face, part.u0, part.u1, part.v0, part.v1, color, normal)
    }
  }
}

/** Bản đủ chi tiết của thùng kín: sàn ván, ba vách có gân; `hole` là ô chừa trống trên vách z = 0 để nơi gọi vẽ thứ khác vào đó. */
export function writeContainer(out: QuadWriter, { length: L, width: W, height: H }: ContainerBox, colors: ShellColors, hole: Rect | null = null) {
  const { floor, front, left, right } = boxFaces(W, H)
  // Ván sàn dọc thùng, xen hai sắc rất gần nhau; ván cuối hẹp hơn để vừa đúng bề rộng
  for (let z = 0, i = 0; z < W - 1e-6; z += PLANK_WIDTH, i++) {
    out.quad(floor, z, Math.min(W, z + PLANK_WIDTH), 0, L, i % 2 ? scale(colors.floor, 0.95) : colors.floor)
  }
  writeWall(out, front, W, H, colors, false)
  writeWall(out, left, L, H, colors, true, hole)
  writeWall(out, right, L, H, colors, true)
}

/**
 * Sàn + vách trước + hai vách bên. `detail` tắt (tier low): mỗi mặt một ô một màu như bản cũ — vẫn một draw call.
 */
export function containerShell(box: ContainerBox, colors: ShellColors, detail: boolean): ShellGeometry {
  const { length: L, width: W, height: H } = box
  const out = new QuadWriter()
  if (detail) writeContainer(out, box, colors)
  else {
    const { floor, front, left, right } = boxFaces(W, H)
    out.quad(floor, 0, W, 0, L, colors.floor)
    out.quad(front, 0, W, 0, H, colors.wall)
    out.quad(left, 0, L, 0, H, colors.wall)
    out.quad(right, 0, L, 0, H, colors.wall)
  }
  return { positions: new Float32Array(out.positions), normals: new Float32Array(out.normals), colors: new Float32Array(out.colors) }
}

const piece = (min: [number, number, number], max: [number, number, number], tone: FrameTone): FramePiece => ({ min, max, tone })

/** Vị trí tâm các đà nóc ngang, cách đều, không trùng hai đầu thùng. */
export function roofBeamCenters(length: number): number[] {
  const count = Math.max(1, Math.round(length / ROOF_BEAM_PITCH) - 1)
  return Array.from({ length: count }, (_, i) => (length * (i + 1)) / (count + 1))
}

/**
 * Hộp đặc của khung thùng. Gờ hai bên và ngưỡng cửa có ở mọi tier; `detail` thêm trụ góc trước, xà dọc nóc, xà ngang
 * nóc trước / sau và đà nóc ngang — tất cả nằm ngoài lòng thùng (x ≤ 0, y ≤ 0, y ≥ H, z ≤ 0 hoặc z ≥ W) nên không chạm kiện nào.
 */
export function containerFrame({ length: L, width: W, height: H }: ContainerBox, detail: boolean): FramePiece[] {
  const t = SKIRT_THICKNESS, m = FRAME_MEMBER
  // Gờ bám mặt ngoài hai vách, ngưỡng cửa ngay dưới mép sàn sau: không mảnh nào lấn vào lòng thùng
  const pieces = [
    piece([0, 0, -t], [L, SKIRT_HEIGHT, 0], 'skirt'),
    piece([0, 0, W], [L, SKIRT_HEIGHT, W + t], 'skirt'),
    piece([L - t, -0.06, 0], [L + t, 0, W], 'skirt'),
  ]
  if (!detail) return pieces
  pieces.push(
    piece([-m, 0, -m], [0, H + m, 0], 'skirt'),
    piece([-m, 0, W], [0, H + m, W + m], 'skirt'),
    piece([-m, H, -m], [L, H + m, 0], 'skirt'),
    piece([-m, H, W], [L, H + m, W + m], 'skirt'),
    piece([-m, H, 0], [0, H + m, W], 'skirt'),
    piece([L - m, H, 0], [L, H + m, W], 'beam'),
    ...roofBeamCenters(L).map((x) => piece([x - ROOF_BEAM_WIDTH / 2, H, 0], [x + ROOF_BEAM_WIDTH / 2, H + ROOF_BEAM_DEPTH, W], 'beam')),
  )
  return pieces
}

/** 12 cạnh của lòng thùng, mỗi cạnh hai điểm liền nhau (cho `LineSegments`). */
export function containerEdges({ length: L, width: W, height: H }: ContainerBox): Float32Array {
  const corners = (y: number) => [[0, y, 0], [L, y, 0], [L, y, W], [0, y, W]]
  const values: number[] = []
  for (const y of [0, H]) {
    const ring = corners(y)
    ring.forEach((p, i) => values.push(...p, ...ring[(i + 1) % 4]!))
  }
  const bottom = corners(0), top = corners(H)
  bottom.forEach((p, i) => values.push(...p, ...top[i]!))
  return new Float32Array(values)
}

/** Vạch và khoảng hở của cạnh đứt ở phần thùng hở. */
const DASH = 0.08, DASH_PITCH = 0.26

/** Cạnh lòng thùng của thân hở nóc: đáy và chân cạnh đứng liền nét tới mép thành `board`, phía trên chỉ còn vạch đứt thưa. */
export function openTopEdges(box: ContainerBox, board: number): Float32Array {
  const edges = containerEdges(box), values: number[] = []
  const dashed = (a: readonly number[], b: readonly number[]) => {
    const length = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!), count = Math.max(1, Math.round(length / DASH_PITCH))
    const at = (d: number) => a.map((v, k) => v + ((b[k]! - v) * d) / length)
    for (let i = 0; i < count; i++) {
      const middle = ((i + 0.5) * length) / count
      values.push(...at(middle - DASH / 2), ...at(middle + DASH / 2))
    }
  }
  for (let i = 0; i < edges.length; i += 6) {
    const a = [...edges.subarray(i, i + 3)], b = [...edges.subarray(i + 3, i + 6)]
    if (a[1] === b[1]) { if (a[1]) dashed(a, b); else values.push(...a, ...b); continue }
    const rail = [a[0]!, board, a[2]!]
    values.push(...a, ...rail)
    dashed(rail, b)
  }
  return new Float32Array(values)
}
