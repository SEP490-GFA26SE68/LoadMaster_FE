import { describe, expect, it } from 'vitest'
import { DROP_MS, DROP_TOTAL_MS, dropDelays, sampleGrid, sampleLoad } from './run-truck-boxes'

const TRUCK = { length: 7.2, width: 2.35, height: 2.4 }
const VAN = { length: 2.7, width: 1.5, height: 1.3 }
const LONG = { length: 12, width: 2.4, height: 2.5 }

const boxesOf = (load: ReturnType<typeof sampleLoad>) => load.columns.flatMap((column) =>
  column.boxes.map((box) => ({ ...box, x: column.x, length: column.length })))

describe('lưới khối mẫu', () => {
  it.each([['xe tải', TRUCK], ['xe van', VAN], ['xe dài', LONG]])('%s: 96–144 khối, cạnh dài nhất không quá 1,5 lần cạnh ngắn nhất', (_, size) => {
    const { columns, rows, tiers } = sampleGrid(size)
    const total = columns * rows * tiers
    expect(total).toBeGreaterThanOrEqual(96)
    expect(total).toBeLessThanOrEqual(144)
    const sides = [size.length / columns, size.width / rows, size.height / tiers]
    expect(Math.max(...sides) / Math.min(...sides)).toBeLessThanOrEqual(1.5)
  })
})

describe('sampleLoad: số khối và chiều dài theo số thật', () => {
  it('chưa có số kiện thì không có khối nào', () => {
    expect(sampleLoad(TRUCK, null, null)).toEqual({ columns: [], shown: 0, total: 99 })
  })

  it('tỉ lệ khối không bao giờ vượt tỉ lệ kiện xếp được', () => {
    for (const share of [0, 0.004, 0.33, 0.5, 143 / 150, 0.999, 1]) {
      const load = sampleLoad(TRUCK, share, null)
      expect(load.shown / load.total).toBeLessThanOrEqual(share)
      expect(boxesOf(load)).toHaveLength(load.shown)
    }
    expect(sampleLoad(TRUCK, 1, null).shown).toBe(99)
    expect(sampleLoad(TRUCK, 143 / 150, null).shown).toBe(94)
  })

  it('mọi khối nằm trong lòng thùng và không khối nào chồng khối khác', () => {
    for (const size of [TRUCK, VAN, LONG]) {
      for (const used of [null, 0.2 * size.length, 0.71 * size.length, size.length]) {
        const boxes = boxesOf(sampleLoad(size, 0.87, used))
        for (const box of boxes) {
          expect(box.x).toBeGreaterThanOrEqual(0)
          expect(box.x + box.length).toBeLessThanOrEqual(size.length + 1e-9)
          expect(box.y + box.width).toBeLessThanOrEqual(size.width + 1e-9)
          expect(box.z + box.height).toBeLessThanOrEqual(size.height + 1e-9)
        }
        const places = new Set(boxes.map((box) => [box.x, box.y, box.z].map((value) => value.toFixed(4)).join('|')))
        expect(places.size).toBe(boxes.length)
      }
    }
  })

  it('có chiều dài đã dùng thì khối kết thúc đúng tại vạch, không vượt', () => {
    for (const share of [0.3, 0.87, 1]) {
      for (const used of [1.4, 5.12, 7.2]) {
        const load = sampleLoad(TRUCK, share, used)
        const end = Math.max(...load.columns.map((column) => column.x + column.length))
        expect(end).toBeCloseTo(used, 6)
      }
    }
  })

  it('ít kiện mà chiều dài đã dùng lớn thì khối trải thấp trên sàn, không kéo dài từng khối', () => {
    const load = sampleLoad(TRUCK, 0.3, 7)
    expect(load.shown).toBe(29)
    expect(load.columns).toHaveLength(11)
    expect(Math.max(...load.columns.map((column) => column.boxes.length))).toBe(3)
    expect(load.columns[0]!.length).toBeLessThan(0.7)
  })

  it('không có chiều dài thì xếp đầy từ vách trước ra cửa', () => {
    const load = sampleLoad(TRUCK, 0.5, null)
    expect(load.shown).toBe(49)
    expect(load.columns.map((column) => column.boxes.length)).toEqual([9, 9, 9, 9, 9, 4])
    expect(load.columns[0]!.x).toBe(0)
  })

  it('chiều dài máy chủ báo dài hơn lòng thùng thì khối vẫn nằm trong thùng', () => {
    const load = sampleLoad(TRUCK, 1, 9)
    expect(Math.max(...load.columns.map((column) => column.x + column.length))).toBeCloseTo(7.2, 6)
  })
})

describe('dropDelays: độ trễ của khối vừa thêm', () => {
  it('chỉ khối mới có độ trễ, theo thứ tự', () => {
    const delays = dropDelays(['0-0', '0-1'], ['0-0', '0-1', '1-0', '1-1'])
    expect([...delays.keys()]).toEqual(['1-0', '1-1'])
    expect(delays.get('1-0')).toBe(0)
    expect(delays.get('1-1')).toBeGreaterThan(0)
  })

  it('cả lượt rơi xong trong 900 ms dù bao nhiêu khối', () => {
    expect(DROP_MS).toBe(380)
    expect(DROP_TOTAL_MS).toBe(900)
    for (const count of [1, 2, 20, 144]) {
      const delays = [...dropDelays([], Array.from({ length: count }, (_, index) => `${index}`)).values()]
      expect(Math.max(...delays) + DROP_MS).toBeLessThanOrEqual(DROP_TOTAL_MS)
    }
  })
})
