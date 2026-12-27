import type { VanBodyStyle } from '@/types/vehicle-body-style'
import { steps } from './van-mesh'
import type { P2 } from './van-shape'
import type { VanSurface } from './van-surface'

/**
 * Ô kính của van (thuần, không React): kính gió trên mặt mũi và cửa sổ hai hông. Cột lưới của vỏ sơn chạy đúng theo mép ô nên vỏ bỏ trống được
 * cả ô; kính, viền đen và lót trong cabin đọc cùng số ở đây nên không lệch nhau.
 */
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export interface ScreenArea {
  readonly low: number
  readonly high: number
  /** Nửa bề rộng ô theo σ của `VanSurface.nose` */
  sigma(y: number): number
}

/** Chân kính gió và chân cửa sổ hông nằm cùng một cao độ, để chung hàng lưới. */
const SILL_ABOVE_COWL = 0.04

export function screenArea({ profile }: VanSurface): ScreenArea {
  const low = profile.cowl + SILL_ABOVE_COWL
  const high = profile.glassTop - 0.005
  return { low, high, sigma: (y) => 0.86 - 0.04 * clamp((y - low) / (high - low), 0, 1) }
}

export interface SideWindow {
  /** Đa giác lồi (x, y), ngược chiều kim đồng hồ */
  readonly corners: readonly P2[]
  front(y: number): number
  back(y: number): number
}

/** Kính cửa bắt đầu sau trụ A chừng này; mép sau cách vách trước lòng thùng. */
const A_PILLAR = 0.1
const REAR_GAP = 0.1
/** Bề rộng nhỏ nhất của một cột lưới, để không có tam giác rỗng ở đỉnh ô tam giác. */
const THIN = 0.012
/** Vách chia ô kính: cách mép trước `at`, rộng `gap`. Mũi ngắn có ô tam giác nhỏ trước cửa; cỡ trung có trụ B rồi tới ô dài. */
const CUTS: Record<VanBodyStyle, { at: number; gap: number } | null> = {
  VAN_MINI_FLAT: null,
  VAN_MINI_HOOD: { at: 0.25, gap: 0.04 },
  VAN_MID: { at: 0.78, gap: 0.1 },
  VAN_LARGE: null,
}

export function sideWindows(surface: VanSurface): readonly SideWindow[] {
  const { profile, shape, shoulderY } = surface
  const low = profile.cowl + SILL_ABOVE_COWL
  const top = Math.min(shoulderY - 0.02, profile.glassTop - 0.03)
  const back = -REAR_GAP
  if (top - low < 0.12) return []
  const [x0, x1] = [surface.nose(low, 1)[0] + A_PILLAR, surface.nose(top, 1)[0] + A_PILLAR]
  if (back - x1 < 0.15) return []
  const edge = (y: number) => x0 + ((x1 - x0) * (y - low)) / (top - low)
  const levelOf = (x: number) => low + ((x - x0) * (top - low)) / (x1 - x0)
  const cut = CUTS[shape.style]
  if (!cut || back - x0 < cut.at + cut.gap + 0.25) return [pane(edge, back, low, top)]
  const [end, start] = [x0 + cut.at, x0 + cut.at + cut.gap]
  const first: SideWindow = x1 > end - THIN
    ? { corners: [[x0, low], [end, low], [end, levelOf(end)]], front: (y) => Math.min(edge(y), end - THIN), back: () => end }
    : pane(edge, end, low, top)
  const second: SideWindow = x1 > start
    ? { corners: [[start, low], [back, low], [back, top], [x1, top], [start, levelOf(start)]], front: (y) => Math.max(start, edge(y)), back: () => back }
    : pane(() => start, back, low, top)
  return [first, second]
}

const pane = (front: (y: number) => number, back: number, low: number, top: number): SideWindow =>
  ({ corners: [[front(low), low], [back, low], [back, top], [front(top), top]], front, back: () => back })

/** Cửa trước của cabin theo ô kính của nó: chân trước, chân sau, đỉnh sau, đỉnh trước. Cỡ trung chỉ gồm ô thứ nhất. */
export function cabDoorPane(surface: VanSurface): readonly [P2, P2, P2, P2] | null {
  const windows = sideWindows(surface)
  const last = surface.shape.style === 'VAN_MID' ? windows[0] : windows.at(-1)
  if (!last) return null
  const [low, top] = [windows[0]!.corners[0]![1], Math.max(...last.corners.map(([, y]) => y))]
  return [windows[0]!.corners[0]!, [last.back(low), low], [last.back(top), top], [last.front(top), top]]
}

/** Các hàng lưới phải có để mép ô nằm đúng trên hàng. */
export function openingRows(surface: VanSurface): number[] {
  const { low, high } = screenArea(surface)
  return [low, high, ...sideWindows(surface).flatMap((w) => w.corners.map(([, y]) => y))]
}

export interface GridGuide {
  /** Vị trí mọi cột ở cao độ y */
  at(y: number): number[]
  /** Ô lưới giữa cột c và c + 1, từ hàng `from` tới `to`, có bỏ trống không */
  open(c: number, from: number, to: number): boolean
}

const within = (from: number, to: number, low: number, high: number) => from > low - 1e-6 && to < high + 1e-6

/** Cột σ của mũi: cột gần mép kính gió nhất chạy đúng theo mép, hai phía giãn đều; từ chân kính xuống sàn trả dần về cột gốc. */
export function noseGuide(surface: VanSurface, columns: readonly number[], glazed: boolean): GridGuide {
  if (!glazed) return { at: () => [...columns], open: () => false }
  const { low, high, sigma } = screenArea(surface)
  const half = (columns.length - 1) / 2
  const right = columns.slice(half)
  const k = right.reduce((best, s, i) => (Math.abs(s - 0.84) < Math.abs(right[best]! - 0.84) ? i : best), 1)
  const base = right[k]!
  return {
    at: (y) => columns.map((value) => {
      const s = Math.abs(value), edge = sigma(y)
      const bent = s <= base ? (s * edge) / base : edge + ((s - base) / (1 - base)) * (1 - edge)
      return Math.sign(value) * (s + (bent - s) * clamp(y / low, 0, 1))
    }),
    open: (c, from, to) => c >= half - k && c < half + k && within(from, to, low, high),
  }
}

/** Khoảng cột hông rộng nhất, để vỏ không võng khỏi mặt cong quá vài milimét. */
const FLANK_STEP = 0.3

/** Cột x của hông cabin, từ góc mũi tới vách trước lòng thùng; ngoài khoảng cửa sổ thì giữ tỷ lệ của mép gần nhất. */
export function flankGuide(surface: VanSurface, glazed: boolean): GridGuide {
  const start = (y: number) => surface.nose(y, 1)[0]
  const windows = glazed ? sideWindows(surface) : []
  if (!windows.length) {
    const share = steps(1, 0, glazed ? 6 : 3)
    return { at: (y) => share.map((t) => start(y) * t), open: () => false }
  }
  const low = windows[0]!.corners[0]![1]
  const top = Math.max(...windows.flatMap((w) => w.corners.map(([, y]) => y)))
  const edges = (y: number) => {
    // Trụ A ngả ra sau có thể vượt qua cả ô nhỏ phía trước: các cột đó thu lại thành khe mảnh, không bao giờ cắt nhau
    const line = [start(y)]
    const after = (x: number) => line.push(Math.max(line.at(-1)! + THIN, x))
    for (const w of windows) {
      after(w.front(y))
      after(w.back(y))
    }
    return [...line, 0]
  }
  const base = edges(low)
  const parts = base.slice(1).map((x, i) => Math.max(1, Math.ceil((x - base[i]!) / FLANK_STEP)))
  const owner = parts.flatMap((n, i) => Array.from({ length: n }, () => i))
  return {
    at: (y) => {
      const line = edges(clamp(y, low, top))
      const share = parts.flatMap((n, i) => steps(line[i]!, line[i + 1]!, n).slice(0, -1)).map((x) => x / line[0]!)
      return [...share, 0].map((t) => start(y) * t)
    },
    open: (c, from, to) => {
      const w = owner[c]! % 2 === 1 ? windows[(owner[c]! - 1) / 2] : undefined
      return !!w && within(from, to, low, Math.max(...w.corners.map(([, y]) => y)))
    },
  }
}
