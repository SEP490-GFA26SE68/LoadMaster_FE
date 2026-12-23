import { describe, expect, test } from 'vitest'
import type { RevisionThumbnail } from '@/components/revision-thumbnail'
import type { IsoBox } from '@/lib/isometric'
import { FINALE_MAX_FACES, finaleShell, finaleWaves } from './finale-figure'

const cube = (x: number, y: number, z: number, color = '#E69F00', size = 1): IsoBox => ({ x, y, z, length: size, width: size, height: size, color })
const figureOf = (boxes: IsoBox[], container = { length: 7.2, width: 3, height: 3 }) => ({
  waves: finaleWaves({ container, boxes, placedCount: boxes.length } satisfies RevisionThumbnail),
  shell: finaleShell(container).behind,
})

describe('hình của thẻ cảnh kết', () => {
  test('khối 3 × 3 × 3 sát nhau: chỉ vẽ 27 mặt còn thấy được thay vì 81', () => {
    const { waves } = figureOf(Array.from({ length: 27 }, (_, index) => cube(Math.floor(index / 9), Math.floor(index / 3) % 3, index % 3)))
    expect(waves.flat()).toHaveLength(27)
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

  test('ba thẻ cùng lúc không quá 1.100 phần tử SVG, kể cả khi mặt nào cũng lộ', () => {
    // 1.000 kiện rời nhau: 3.000 mặt đều lộ
    const boxes = Array.from({ length: 1_000 }, (_, index) => cube(Math.floor(index / 100) * 0.7, (Math.floor(index / 10) % 10) * 0.3, (index % 10) * 0.3, '#009E73', 0.2))
    const { waves, shell } = figureOf(boxes)
    const faces = waves.flat().length
    expect(faces).toBeLessThanOrEqual(FINALE_MAX_FACES)
    expect(faces).toBeGreaterThan(FINALE_MAX_FACES - 3)
    // Mỗi thẻ thêm vỏ thùng, gờ trước, viền nóc và chính thẻ svg; phần còn lại của hộp dưới 70 phần tử
    expect(3 * (faces + waves.length + shell.length + 3) + 70).toBeLessThanOrEqual(1_100)
  })
})
