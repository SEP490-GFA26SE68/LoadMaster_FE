import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { HULL_PADDING, hullPadding, RESTRAINT_PADDING } from '@/features/viewer3d/scene/cargo-buffers'

/**
 * Viền của kiện dễ đổ, dễ trượt phải tách được khỏi tám màu điểm giao với cả người mù màu. Mốc lấy từ chính bảng tám màu: hai màu gần
 * nhau nhất của bảng cách nhau 21,7 (mắt thường) và 10,9 (mù màu lam vàng), nên viền phải cách mọi màu ít nhất 20 và 10.
 * Ma trận: Machado và cộng sự 2009, mức nặng nhất. Khoảng cách: CIEDE2000.
 */
const css = readFileSync('src/index.css', 'utf8')
function token(name: string): string {
  const value = new RegExp(`${name}:\\s*([^;]+);`).exec(css)?.[1].trim() ?? ''
  const alias = /^var\((--[\w-]+)\)$/.exec(value)?.[1]
  return alias ? token(alias) : value
}

type Triple = [number, number, number]
const times = (m: readonly Triple[], [a, b, c]: Triple) => m.map((row) => row[0] * a + row[1] * b + row[2] * c) as Triple
const linear = (hex: string) => [1, 3, 5].map((i) => {
  const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}) as Triple
const XYZ: readonly Triple[] = [[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.072175], [0.0193339, 0.119192, 0.9503041]]
const VISION: Record<string, readonly Triple[]> = {
  'mắt thường': [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
}
function lab(rgb: Triple): Triple {
  const white = times(XYZ, [1, 1, 1])
  const [x, y, z] = times(XYZ, rgb.map((c) => Math.min(1, Math.max(0, c))) as Triple).map((v, i) => {
    const t = v / white[i]
    return t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116
  })
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const rad = (deg: number) => (deg * Math.PI) / 180
function ciede2000([l1, a1, b1]: Triple, [l2, a2, b2]: Triple): number {
  const chroma7 = ((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2) ** 7
  const g = 1.5 - 0.5 * Math.sqrt(chroma7 / (chroma7 + 25 ** 7))
  const c1 = Math.hypot(a1 * g, b1), c2 = Math.hypot(a2 * g, b2)
  const hue = (a: number, b: number) => ((Math.atan2(b, a * g) * 180) / Math.PI + 360) % 360
  const h1 = hue(a1, b1), h2 = hue(a2, b2)
  let dh = h2 - h1
  if (Math.abs(dh) > 180) dh -= Math.sign(dh) * 360
  const l = (l1 + l2) / 2, c = (c1 + c2) / 2
  const h = (h1 + dh / 2 + 360) % 360
  const t = 1 - 0.17 * Math.cos(rad(h - 30)) + 0.24 * Math.cos(rad(2 * h)) + 0.32 * Math.cos(rad(3 * h + 6)) - 0.2 * Math.cos(rad(4 * h - 63))
  const dl = (l2 - l1) / (1 + (0.015 * (l - 50) ** 2) / Math.sqrt(20 + (l - 50) ** 2))
  const dc = (c2 - c1) / (1 + 0.045 * c)
  const dH = (2 * Math.sqrt(c1 * c2) * Math.sin(rad(dh / 2))) / (1 + 0.015 * c * t)
  const rt = -2 * Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7)) * Math.sin(rad(60 * Math.exp(-(((h - 275) / 25) ** 2))))
  return Math.sqrt(dl ** 2 + dc ** 2 + dH ** 2 + rt * dc * dH)
}

test('phép đo khớp bảng số kiểm của CIEDE2000', () => {
  // Cặp 1 và 17 của bộ số Sharma, Wu, Dalal (2005)
  expect(ciede2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3)
  expect(ciede2000([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 3)
})

describe('màu viền kiện dễ đổ, dễ trượt', () => {
  test.each(Object.keys(VISION))('cách cả tám màu điểm giao: %s', (vision) => {
    const seen = (name: string) => lab(times(VISION[vision], linear(token(name))))
    const mark = seen('--restraint-mark')
    const least = vision === 'mắt thường' ? 20 : 10
    for (let stop = 1; stop <= 8; stop += 1) expect(ciede2000(mark, seen(`--stop-${stop}`)), `điểm ${stop}`).toBeGreaterThan(least)
  })

  test('không lẫn với viền kiện chắn lối dỡ và màu kiện hiện tại', () => {
    const plain = (name: string) => lab(linear(token(name)))
    expect(ciede2000(plain('--restraint-mark'), plain('--warning'))).toBeGreaterThan(20)
    expect(ciede2000(plain('--restraint-mark'), plain('--highlight'))).toBeGreaterThan(20)
  })
})

describe('vỏ viền của một kiện', () => {
  test('kiện dễ đổ, dễ trượt có viền dày hơn kiện chắn lối dỡ, ở mọi tier', () => {
    expect(RESTRAINT_PADDING).toBeGreaterThan(HULL_PADDING * 2)
    for (const outlines of [true, false]) {
      expect(hullPadding('opaque', 'restraint', outlines)).toBe(RESTRAINT_PADDING)
      expect(hullPadding('opaque', 'blocker', outlines)).toBe(HULL_PADDING)
    }
  })

  test('kiện thường chỉ có viền khi tier vẽ viền; kiện mờ hay ẩn thì không', () => {
    expect(hullPadding('opaque', 'normal', true)).toBe(HULL_PADDING)
    expect(hullPadding('opaque', undefined, false)).toBe(0)
    expect(hullPadding('dim', 'restraint', true)).toBe(0)
    expect(hullPadding('hidden', 'restraint', true)).toBe(0)
  })
})
