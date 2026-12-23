import { describe, expect, test } from 'vitest'
import { cargoCaption, drawnCargo, realLayoutOf, REAL_MAX_BOXES, samePlace, type RealLayout } from './real-layout'

/** Lòng thùng 7,2 × 2,35 × 2,4 m của xe mẫu. */
const SIZE = { length: 7.2, width: 2.35, height: 2.4 }

const layout = (rows: readonly (readonly number[])[]): RealLayout => {
  const parsed = realLayoutOf(rows)
  if (parsed === null) throw new Error('gói mẫu sai dạng')
  return parsed
}

/** Lưới khối 40 × 30 × 25 cm sát nhau, `columns` × `rows` × `tiers`. */
const grid = (columns: number, rows: number, tiers: number) =>
  Array.from({ length: columns * rows * tiers }, (_, index) => {
    const column = Math.floor(index / (rows * tiers))
    const row = Math.floor(index / tiers) % rows
    return [column * 400, row * 300, (index % tiers) * 250, 400, 300, 250, 1]
  })

describe('realLayoutOf', () => {
  test('mỗi kiện là bảy số nguyên 0,1 cm; chiều dài đã dùng là mặt sau xa nhất', () => {
    expect(realLayoutOf([[0, 0, 0, 600, 400, 300, 1], [600, 55, 0, 805, 400, 300, 2]])).toEqual({
      boxes: [
        { x: 0, y: 0, z: 0, length: 60, width: 40, height: 30, stop: 1 },
        { x: 60, y: 5.5, z: 0, length: 80.5, width: 40, height: 30, stop: 2 },
      ],
      usedLengthCm: 140.5,
    })
  })

  test.each([
    ['không phải mảng', null],
    ['không có kiện nào', []],
    ['thiếu số', [[0, 0, 0, 600, 400, 300]]],
    ['toạ độ âm', [[-1, 0, 0, 600, 400, 300, 1]]],
    ['kích thước bằng 0', [[0, 0, 0, 600, 0, 300, 1]]],
    ['chữ lẫn trong số', [[0, 0, 0, 600, '400', 300, 1]]],
    ['điểm giao không hợp lệ', [[0, 0, 0, 600, 400, 300, 0]]],
    ['một kiện hỏng giữa các kiện đúng', [[0, 0, 0, 600, 400, 300, 1], null]],
  ])('%s: không dùng được cả gói, không vẽ một phần', (_, rows) => {
    expect(realLayoutOf(rows)).toBeNull()
  })
})

describe('drawnCargo', () => {
  test('lật trái phải như ảnh thu nhỏ: khối bắt đầu tại rộng thùng − y − rộng kiện', () => {
    const cargo = drawnCargo(layout([[0, 0, 0, 600, 400, 300, 3]]), SIZE)
    expect(cargo?.boxes).toHaveLength(1)
    expect(cargo?.boxes[0]).toMatchObject({ stop: 3, box: { x: 0, z: 0, length: 0.6, width: 0.4, height: 0.3 } })
    expect(cargo?.boxes[0]?.box.y).toBeCloseTo(1.95, 6)
    expect(cargo?.placed).toBe(1)
  })

  test('vẽ xa trước gần sau, kể cả khi kiện dài đứng trước kiện nhỏ', () => {
    // y của phương án đếm từ vách xa của hình, lật lại: kiện dài (y 0–50) nằm gần người nhìn, kiện nhỏ (y 50–100) nằm khuất sau nó.
    const cargo = drawnCargo(layout([[0, 0, 0, 2000, 500, 400, 1], [1500, 500, 0, 400, 500, 400, 2]]), SIZE)
    expect(cargo?.boxes.map(({ stop }) => stop)).toEqual([2, 1])
  })

  test('kiện chồng lên trên vẽ sau kiện đỡ', () => {
    const cargo = drawnCargo(layout([[0, 0, 400, 1200, 1000, 400, 2], [0, 0, 0, 1200, 1000, 400, 1]]), SIZE)
    expect(cargo?.boxes.map(({ stop }) => stop)).toEqual([1, 2])
  })

  test('quá trần thì bỏ kiện nằm khuất trước, kiện lộ mặt vẫn đủ', () => {
    const rows = grid(12, 7, 9)
    expect(rows.length).toBe(756)
    const cargo = drawnCargo(layout(rows), SIZE)
    expect(cargo?.placed).toBe(756)
    expect(cargo?.boxes).toHaveLength(REAL_MAX_BOXES)
    const drawn = new Set(cargo?.boxes.map(({ index }) => index))
    // Lộ mặt: lớp trên cùng, hàng sát cửa sau, hàng sát vách gần (y nhỏ của phương án, vì hình lật trái phải)
    const visible = rows.flatMap(([x, y, z], index) => (z === 2000 || x === 4400 || y === 0 ? [index] : []))
    expect(visible.length).toBeLessThanOrEqual(REAL_MAX_BOXES)
    expect(visible.filter((index) => !drawn.has(index))).toEqual([])
  })

  test('điểm giao có trong hình, mỗi điểm một lần, theo thứ tự', () => {
    const cargo = drawnCargo(layout([[0, 0, 0, 600, 400, 300, 3], [600, 0, 0, 600, 400, 300, 1], [1200, 0, 0, 600, 400, 300, 3]]), SIZE)
    expect(cargo?.stops).toEqual([1, 3])
  })

  test('kiện ra ngoài lòng thùng (xe đã khác xe của gói): không vẽ', () => {
    expect(drawnCargo(layout([[6900, 0, 0, 600, 400, 300, 1]]), SIZE)).toBeNull()
  })
})

describe('cargoCaption', () => {
  const real = drawnCargo(layout([[0, 0, 0, 600, 400, 300, 1], [600, 0, 0, 600, 400, 300, 1]]), SIZE)
  const best = { placed: 2, usedLengthCm: 120 }

  test('câu ghi chú luôn khớp với hình đang vẽ', () => {
    expect(cargoCaption(null, best)).toBe('sample')
    expect(cargoCaption(real, best)).toBe('real')
    // Máy chủ làm tròn chiều dài
    expect(cargoCaption(real, { ...best, usedLengthCm: 120.4 })).toBe('real')
    expect(cargoCaption(real, { ...best, usedLengthCm: null })).toBe('real')
  })

  test('số đã đi tiếp mà hình còn là cách xếp cũ: nói đó là cách trước', () => {
    expect(cargoCaption(real, { ...best, placed: 3 })).toBe('earlier')
    expect(cargoCaption(real, { ...best, usedLengthCm: 110 })).toBe('earlier')
  })
})

describe('samePlace', () => {
  const box = { x: 1.2, y: 0.4, z: 0, length: 0.6, width: 0.4, height: 0.3 }

  test('cách xếp sau dựng lại mọi kiện từ gói mới: kiện đứng nguyên chỗ thì không phải vẽ lại', () => {
    expect(samePlace(box, { ...box })).toBe(true)
  })

  test('đổi chỗ hay xoay trên bất kỳ trục nào đều phải vẽ lại', () => {
    for (const axis of ['x', 'y', 'z', 'length', 'width', 'height'] as const) expect(samePlace(box, { ...box, [axis]: box[axis] + 0.01 })).toBe(false)
  })
})
