import { describe, expect, it } from 'vitest'
import { columnPaths, drawColumns, DROP_MS, DROP_TOTAL_MS, dropDelays, sampleBox, sampleGrid, sampleLoad, type SampleLoad } from './run-truck-boxes'

const TRUCK = { length: 7.2, width: 2.35, height: 2.4 }
const VAN = { length: 2.7, width: 1.5, height: 1.3 }
const LONG = { length: 12, width: 2.4, height: 2.5 }

const boxesOf = (load: SampleLoad) => load.columns.flatMap((column) => Array.from({ length: column.count }, (_, slot) => sampleBox(column, slot)))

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
    expect(sampleLoad(TRUCK, null, null)).toMatchObject({ columns: [], shown: 0, total: 99 })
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
    expect(Math.max(...load.columns.map((column) => column.count))).toBe(3)
    expect(load.columns[0]!.length).toBeLessThan(0.7)
  })

  it('không có chiều dài thì xếp đầy từ vách trước ra cửa', () => {
    const load = sampleLoad(TRUCK, 0.5, null)
    expect(load.shown).toBe(49)
    expect(load.columns.map((column) => column.count)).toEqual([9, 9, 9, 9, 9, 4])
    expect(load.columns[0]!.x).toBe(0)
  })

  it('chiều dài máy chủ báo dài hơn lòng thùng thì khối vẫn nằm trong thùng', () => {
    const load = sampleLoad(TRUCK, 1, 9)
    expect(Math.max(...load.columns.map((column) => column.x + column.length))).toBeCloseTo(7.2, 6)
  })
})

describe('drawColumns: khối nào đứng yên, khối nào rơi', () => {
  const draw = (share: number, used: number | null, before: ReturnType<typeof drawColumns> = []) => drawColumns(before, sampleLoad(TRUCK, share, used).columns)
  /** Nhóm bắt đầu rơi ở lần vẽ này: cột giữ nguyên object thì không vẽ lại, nên khối cũ của nó không rơi lại. */
  const newFalls = (columns: ReturnType<typeof drawColumns>, before: ReturnType<typeof drawColumns> = []) =>
    columns.flatMap((column, index) => (column === before[index] ? [] : column.falls))
  const falling = (...args: Parameters<typeof newFalls>) => newFalls(...args).reduce((sum, { from, to }) => sum + to - from, 0)

  it('lần đầu mọi khối đều rơi, đủ số khối của tải', () => {
    const columns = draw(0.5, null)
    expect(columns.every(({ settled }) => settled === 0)).toBe(true)
    expect(falling(columns)).toBe(49)
  })

  it('lần sau chỉ khối mới rơi; cột không đổi giữ đúng object cũ nên không vẽ lại', () => {
    const first = draw(0.5, null)
    const second = draw(0.55, null, first)
    expect(falling(second, first)).toBe(54 - 49)
    expect(second.slice(0, 5).every((column, index) => column === first[index])).toBe(true)
    expect(second[5]).toMatchObject({ settled: 4, count: 9 })
  })

  it('chiều dài đổi mà số khối như cũ: cột dời chỗ, không khối nào rơi lại', () => {
    const first = draw(1, 6.6)
    const second = draw(1, 6.2, first)
    expect(second[1]!.x).not.toBe(first[1]!.x)
    expect(falling(second, first)).toBe(0)
  })

  it('khối bớt đi thì cột bớt theo, không khối nào rơi', () => {
    const first = draw(0.9, null)
    const second = draw(0.5, null, first)
    expect(falling(second, first)).toBe(0)
    expect(second.reduce((sum, { count }) => sum + count, 0)).toBe(49)
  })

  it('không lượt nào quá 24 nhóm chuyển động: ít khối thì rơi từng khối, nhiều thì từng hàng, nhiều nữa thì từng cột', () => {
    for (const size of [TRUCK, VAN, LONG]) {
      for (const share of [0.2, 0.5, 0.79, 1]) {
        const load = sampleLoad(size, share, null)
        const groups = drawColumns([], load.columns).flatMap(({ falls }) => falls)
        expect(groups.length).toBeLessThanOrEqual(24)
        expect(groups.reduce((sum, { from, to }) => sum + to - from, 0)).toBe(load.shown)
      }
    }
    // 49 khối: từng hàng ngang ba khối. Đủ 99 khối: mỗi cột chín khối một nhóm.
    expect(draw(0.5, null).map(({ falls }) => falls.length)).toEqual([3, 3, 3, 3, 3, 2])
    expect(draw(1, null).map(({ falls }) => falls.map(({ from, to }) => to - from))).toEqual(Array.from({ length: 11 }, () => [9]))
    const half = draw(0.5, null)
    const few = newFalls(draw(0.6, null, half), half)
    expect(few).toHaveLength(59 - 49)
    expect(few.every(({ from, to }) => to === from + 1)).toBe(true)
  })

  it('cả lượt rơi xong trong 900 ms, theo thứ tự từ vách trước ra cửa', () => {
    expect(DROP_MS).toBe(380)
    expect(DROP_TOTAL_MS).toBe(900)
    for (const share of [0.02, 0.2, 1]) {
      const delays = draw(share, null).flatMap(({ falls }) => falls.map(({ delay }) => delay))
      expect(delays[0]).toBe(0)
      expect([...delays].sort((a, b) => a - b)).toEqual(delays)
      expect(Math.max(...delays) + DROP_MS).toBeLessThanOrEqual(DROP_TOTAL_MS)
    }
  })
})

describe('columnPaths: chỉ vẽ mặt còn thấy', () => {
  // Phép chiếu thử giữ nguyên ba toạ độ, để đọc lại được mặt nào đã vẽ.
  const project = (x: number, y: number, z: number) => `${x.toFixed(2)}/${y.toFixed(2)}/${z.toFixed(2)}`
  const faces = (path: string) => path.split('Z').filter((part) => part !== '')
  const column = sampleLoad(TRUCK, 1, null).columns[0]!

  it('cột đầy ba hàng ba tầng: nóc chỉ tầng trên, vách gần chỉ hàng gần, phía cửa đủ chín khối', () => {
    const paths = columnPaths(column, 0, 9, project)
    expect(faces(paths.top)).toHaveLength(3)
    expect(faces(paths.side)).toHaveLength(3)
    expect(faces(paths.rear)).toHaveLength(9)
    expect(faces(paths.top).every((face) => face.match(/2\.40/g)?.length === 4)).toBe(true)
    expect(faces(paths.side).every((face) => face.match(/2\.35/g)?.length === 4)).toBe(true)
  })

  it('tầng trên mới có một khối: khối đó lộ vách gần, hai khối dưới hàng gần lộ nóc', () => {
    const paths = columnPaths(column, 0, 4, project)
    expect(faces(paths.rear)).toHaveLength(4)
    expect(faces(paths.top)).toHaveLength(3)
    expect(faces(paths.side)).toHaveLength(2)
  })

  it('không có khối nào thì không có nét nào', () => {
    expect(columnPaths(column, 0, 0, project)).toEqual({ side: '', rear: '', top: '' })
  })
})

describe('dropDelays: độ trễ của kiện thật vừa có mặt', () => {
  it('chỉ kiện mới có độ trễ, theo thứ tự', () => {
    const delays = dropDelays(['0-0', '0-1'], ['0-0', '0-1', '1-0', '1-1'])
    expect([...delays.keys()]).toEqual(['1-0', '1-1'])
    expect(delays.get('1-0')).toBe(0)
    expect(delays.get('1-1')).toBeGreaterThan(0)
  })

  it('cả lượt rơi xong trong 900 ms dù bao nhiêu kiện', () => {
    for (const count of [1, 2, 20, 144]) {
      const delays = [...dropDelays([], Array.from({ length: count }, (_, index) => `${index}`)).values()]
      expect(Math.max(...delays) + DROP_MS).toBeLessThanOrEqual(DROP_TOTAL_MS)
    }
  })
})
