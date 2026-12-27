import { describe, expect, test } from 'vitest'
import type { RevisionThumbnail } from '@/components/revision-thumbnail'
import { boxFaces, createProjector, fitViewBox, type IsoBox } from '@/lib/isometric'
import { paintOrder } from './box-visibility'
import type { FacePath } from './face-paths'
import { finaleShell, finaleWaves, wavePaths } from './finale-figure'

const cube = (x: number, y: number, z: number, color = '#E69F00', size = 1): IsoBox => ({ x, y, z, length: size, width: size, height: size, color })
const figureOf = (boxes: IsoBox[], container = { length: 7.2, width: 3, height: 3 }) => ({
  waves: finaleWaves({ container, boxes, placedCount: boxes.length } satisfies RevisionThumbnail).map((wave) => wavePaths(wave, container)),
  shell: finaleShell(container).behind,
})

/** Kiện xếp từ vách trước ra cửa, cách nhau 4 cm và cao thấp khác nhau nên hầu như không mặt nào bị áp sát; ba màu điểm giao. */
const LOADED = { length: 7.5, width: 2.35, height: 2.4 }
const loaded = (columns: number): IsoBox[] =>
  Array.from({ length: columns * 4 }, (_, stack) => {
    const column = Math.floor(stack / 4)
    const length = LOADED.length / columns
    const color = ['#009E73', '#56B4E9', '#E69F00'][Math.floor((column * 3) / columns)] ?? ''
    return Array.from({ length: 2 + ((column * 3 + stack * 5) % 4) }, (_, layer) => ({ x: column * length, y: (stack % 4) * 0.58, z: layer * 0.46, length: length - 0.04, width: 0.54, height: 0.46, color }))
  }).flat()

/** Một mặt đã đọc ra số: các cạnh (điểm đầu, hướng, độ dài) và hộp bao. */
type Shape = { readonly fill: string; readonly edges: readonly (readonly [number, number, number, number, number])[]; readonly box: readonly [number, number, number, number] }
const shapesOf = (faces: readonly { points: string; fill: string }[]): Shape[] =>
  faces.map(({ points, fill }) => {
    const corners = points.split(' ').map((point) => point.split(',').map(Number) as [number, number])
    const xs = corners.map(([x]) => x)
    const ys = corners.map(([, y]) => y)
    const edges = corners.map(([x, y], index) => {
      const [nextX, nextY] = corners[(index + 1) % corners.length] ?? [0, 0]
      return [x, y, nextX - x, nextY - y, Math.hypot(nextX - x, nextY - y)] as const
    })
    return { fill, edges, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }
  })
/** Các mặt trong những đường vẽ của thẻ, theo đúng thứ tự trình duyệt tô. */
const drawnShapes = (paths: readonly FacePath[]) =>
  shapesOf(paths.flatMap(({ d, fill }) => [...d.matchAll(/M([^Z]+)Z/g)].map(([, points = '']) => ({ points, fill }))))

/** Hình phải giống: vẽ đủ ba mặt của mọi kiện, xa trước gần sau, không bỏ gì. */
function everyFace(boxes: readonly IsoBox[], container = LOADED): Shape[] {
  const { offsetX, offsetY } = fitViewBox(container, 21, 12)
  const project = createProjector(21, offsetX, offsetY)
  return paintOrder(boxes.map((box) => ({ box })), [1, 1, 1]).flatMap(({ box }) => shapesOf(boxFaces(box, project, { topTint: 0.08 })))
}

/** Màu nằm trên cùng ở một điểm; sát cạnh của mặt nào đó thì không xét (`null`), không có mặt nào thì chuỗi rỗng. */
function colorAt(shapes: readonly Shape[], x: number, y: number): string | null {
  let color = ''
  for (const { edges, fill, box } of shapes) {
    if (x < box[0] - 0.4 || y < box[1] - 0.4 || x > box[2] + 0.4 || y > box[3] + 0.4) continue
    const away = edges.map(([left, top, dx, dy, length]) => (dx * (y - top) - dy * (x - left)) / length)
    const inside = Math.max(Math.min(...away), -Math.max(...away))
    if (Math.abs(inside) < 0.4) return null
    if (inside > 0) color = fill
  }
  return color
}

/** Số điểm lưới mà hai hình khác màu, và số điểm đã so (không kể chỗ cả hai hình đều trống). */
function difference(drawn: readonly Shape[], expected: readonly Shape[], container = LOADED) {
  const { width, height } = fitViewBox(container, 21, 12)
  let wrong = 0
  let compared = 0
  for (let y = 1; y < height; y += 2.3) {
    for (let x = 1; x < width; x += 2.3) {
      const color = colorAt(expected, x, y)
      const shown = colorAt(drawn, x, y)
      if (color === null || shown === null || (color === '' && shown === '')) continue
      compared += 1
      if (shown !== color) wrong += 1
    }
  }
  return { wrong, compared }
}

describe('hình của thẻ cảnh kết', () => {
  test.each([12, 24, 60])('%i hàng kiện: hình cuối đúng như vẽ đủ mọi mặt của mọi kiện, không thiếu kiện nào', (columns) => {
    const boxes = loaded(columns)
    const { waves } = figureOf(boxes, LOADED)
    const { wrong, compared } = difference(drawnShapes(waves.flat()), everyFace(boxes))
    expect(compared).toBeGreaterThan(300)
    expect(wrong).toBe(0)
  })

  test('giữa chừng: lượt sau chưa rơi thì các kiện đã vào chỗ vẫn hiện đủ, kể cả mặt sắp bị kiện sau che', () => {
    // 24 kiện sát nhau, mỗi lượt hai kiện: hình sau mỗi lượt phải bằng hình vẽ đủ mọi mặt của đúng các kiện đã rơi
    const boxes = Array.from({ length: 24 }, (_, index) => cube(Math.floor(index / 6) * 0.8, (Math.floor(index / 2) % 3) * 0.78, (index % 2) * 0.8, ['#E69F00', '#56B4E9'][Math.floor(index / 12)], 0.78))
    const { waves } = figureOf(boxes, LOADED)
    const fallen = paintOrder(boxes.map((box) => ({ box })), [1, 1, 1]).map(({ box }) => box)
    expect(waves).toHaveLength(12)
    waves.forEach((_, index) => {
      const { wrong, compared } = difference(drawnShapes(waves.slice(0, index + 1).flat()), everyFace(fallen.slice(0, 2 * (index + 1))))
      expect(compared).toBeGreaterThan(80)
      expect(wrong).toBe(0)
    })
  })

  test('kiện rơi theo lượt từ xa tới gần: lượt đầu là kiện sát vách trước, lượt cuối là kiện sát cửa', () => {
    // Hai kiện cách nhau, hai màu điểm giao: mỗi kiện một lượt, đủ ba mặt
    const { waves } = figureOf([cube(5, 0, 0, '#56B4E9'), cube(0, 0, 0, '#E69F00')])
    expect(waves.map((faces) => faces.length)).toEqual([3, 3])
    // Mặt nóc của `boxFaces` giữ sắc của điểm giao: cam rồi xanh da trời
    expect(waves.map((faces) => faces.at(-1)?.fill.toLowerCase())).toEqual(['#e8a714', '#64baeb'])
  })

  test('phương án nhiều kiện: vài lượt rơi, không phải mỗi kiện một chuyển động', () => {
    const boxes = Array.from({ length: 366 }, (_, index) => cube(Math.floor(index / 36) * 0.6, (Math.floor(index / 6) % 6) * 0.4, (index % 6) * 0.4, '#009E73', 0.4))
    const { waves } = figureOf(boxes, { length: 7.2, width: 2.4, height: 2.4 })
    expect(waves.length).toBeGreaterThan(5)
    expect(waves.length).toBeLessThanOrEqual(12)
    expect(waves.every((faces) => faces.length > 0)).toBe(true)
  })

  test('ba thẻ cùng lúc không quá 1.100 phần tử SVG mà vẫn vẽ đủ mọi mặt đang lộ', () => {
    // 1.000 kiện rời nhau của bốn điểm giao: 3.000 mặt đều lộ
    const colors = ['#009E73', '#56B4E9', '#E69F00', '#F0E442']
    const boxes = Array.from({ length: 1_000 }, (_, index) => cube(Math.floor(index / 100) * 0.7, (Math.floor(index / 10) % 10) * 0.3, (index % 10) * 0.3, colors[Math.floor(index / 250)], 0.2))
    const { waves, shell } = figureOf(boxes)
    expect(waves.flat().map(({ d }) => d).join('').match(/M/g)).toHaveLength(3_000)
    // Mỗi thẻ thêm vỏ thùng, gờ trước, viền nóc và chính thẻ svg; phần còn lại của hộp dưới 70 phần tử
    expect(3 * (waves.flat().length + waves.length + shell.length + 3) + 70).toBeLessThanOrEqual(1_100)
  })
})
