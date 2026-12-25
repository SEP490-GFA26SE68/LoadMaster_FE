import { describe, expect, test } from 'vitest'
import type { IsoBounds } from '@/lib/isometric'
import { mulberry32 } from '@/test/random-plans'
import { openFaces, paintOrder } from './box-visibility'

const box = (x: number, y: number, z: number, length = 1, width = 1, height = 1): IsoBounds => ({ x, y, z, length, width, height })

describe('openFaces', () => {
  test('khối đứng một mình lộ cả ba mặt', () => {
    expect(openFaces([box(0, 0, 0)])).toEqual([{ side: true, rear: true, top: true }])
  })

  test('mặt nào có khối áp sát thì mặt đó không lộ', () => {
    expect(openFaces([box(0, 0, 0), box(1, 0, 0)])[0]).toEqual({ side: true, rear: false, top: true })
    expect(openFaces([box(0, 0, 0), box(0, 1, 0)])[0]).toEqual({ side: false, rear: true, top: true })
    expect(openFaces([box(0, 0, 0), box(0, 0, 1)])[0]).toEqual({ side: true, rear: true, top: false })
  })

  test('che một nửa thì vẫn lộ; hai khối nhỏ ghép lại che kín thì không', () => {
    expect(openFaces([box(0, 0, 0), box(1, 0, 0, 1, 0.5, 1)])[0]?.rear).toBe(true)
    expect(openFaces([box(0, 0, 0), box(1, 0, 0, 1, 0.5, 1), box(1, 0.5, 0, 1, 0.5, 1)])[0]?.rear).toBe(false)
  })

  test('hở tới 2 cm vẫn là áp sát, hở 3 cm thì lộ', () => {
    expect(openFaces([box(0, 0, 0), box(1.02, 0, 0)])[0]?.rear).toBe(false)
    expect(openFaces([box(0, 0, 0), box(1.03, 0, 0)])[0]?.rear).toBe(true)
  })

  test('khối 3 × 3 × 3: chín mặt mỗi phía còn lộ, khối ở giữa khuất hẳn', () => {
    const cube = Array.from({ length: 27 }, (_, index) => box(Math.floor(index / 9), Math.floor(index / 3) % 3, index % 3))
    const faces = openFaces(cube)
    expect(faces.filter(({ side }) => side)).toHaveLength(9)
    expect(faces.filter(({ rear }) => rear)).toHaveLength(9)
    expect(faces.filter(({ top }) => top)).toHaveLength(9)
    expect(faces[13]).toEqual({ side: false, rear: false, top: false })
  })
})

describe('paintOrder', () => {
  test('xa trước gần sau, kể cả khi khối dài đứng trước khối nhỏ có góc xa hơn', () => {
    const long = { name: 'dài', box: box(0, 1, 0, 6, 1, 1) }
    const small = { name: 'nhỏ', box: box(4, 0, 0) }
    expect(paintOrder([long, small], [1, 1, 1]).map(({ name }) => name)).toEqual(['nhỏ', 'dài'])
  })

  // Thùng cắt đôi liên tiếp theo mặt phẳng: kiện dài ngắn lẫn lộn, và quan hệ trước sau không bao giờ thành vòng nên thứ tự đúng luôn có
  test.each([1, 2, 3, 4, 5, 6])('thùng cắt ngẫu nhiên số %i: không kiện nào vẽ sau kiện đứng trước nó', (seed) => {
    const random = mulberry32(seed)
    const pieces = shuffled(cut(box(0, 0, 0, 12, 2.4, 2.4), 7, random), random)
    const drawn = paintOrder(pieces.map((piece) => ({ box: piece })), [1, 0.7, 0.4]).map(({ box: piece }) => piece)

    expect(drawn).toHaveLength(pieces.length)
    const wrong = drawn.flatMap((front, at) => drawn.slice(at + 1).filter((later) => standsBehind(later, front)))
    expect(wrong).toEqual([])
  })
})

const AXES = [['x', 'length'], ['y', 'width'], ['z', 'height']] as const

/** Cắt một khối thành hai theo trục ngẫu nhiên, rồi cắt tiếp từng nửa. */
function cut(piece: IsoBounds, depth: number, random: () => number): IsoBounds[] {
  const [start, size] = AXES[Math.floor(random() * AXES.length)] ?? AXES[0]
  if (depth === 0 || piece[size] < 0.2) return [piece]
  const first = piece[size] * (0.2 + 0.6 * random())
  return [
    ...cut({ ...piece, [size]: first }, depth - 1, random),
    ...cut({ ...piece, [start]: piece[start] + first, [size]: piece[size] - first }, depth - 1, random),
  ]
}

function shuffled<Item>(items: Item[], random: () => number): Item[] {
  return items.map((item) => ({ item, at: random() })).sort((a, b) => a.at - b.at).map(({ item }) => item)
}

/** `a` hết trước chỗ `b` bắt đầu trên một trục, và không trục nào ngược lại. */
function standsBehind(a: IsoBounds, b: IsoBounds) {
  const endsBefore = (one: IsoBounds, two: IsoBounds) => AXES.some(([start, size]) => one[start] + one[size] <= two[start] + 1e-6)
  return endsBefore(a, b) && !endsBefore(b, a)
}
