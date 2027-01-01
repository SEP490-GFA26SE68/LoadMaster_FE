import { describe, expect, it } from 'vitest'
import type { BayWork, DockBay } from '../../dock-types'
import { dayLight, doorLook, doorsInView, firstCentre, openCamera, railScroll, roadSlots, yardLayout } from './yard-view'

const bay = (patch: Partial<Pick<DockBay, 'state' | 'lamp' | 'work' | 'cargo'>>) => ({ state: 'planned', lamp: 'ready', work: null, cargo: null, ...patch }) as const
const work = (step: BayWork['step'], done: number, total: number): BayWork => ({ step, done, total })

describe('doorLook', () => {
  it('đóng cửa cuốn và không có xe khi chuyến còn nháp', () => {
    expect(doorLook(bay({ state: 'draft', lamp: 'off' }))).toMatchObject({ shutter: 'shut', truck: 'out', queue: 0, cargo: 0 })
  })

  it('xe vào cửa, thùng trống khi chuyến đã lập kế hoạch', () => {
    expect(doorLook(bay({ cargo: 0 }))).toEqual({ shutter: 'open', truck: 'in', leaves: 'open', tail: false, belt: false, queue: 0, cargo: 0, lamp: 'ready' })
  })

  it('khu chờ đầy dần theo số kiện đã soạn', () => {
    const queue = (done: number) => doorLook(bay({ state: 'staging', work: work('staging', done, 90), cargo: 0 })).queue
    expect([queue(0), queue(1), queue(31), queue(61), queue(90)]).toEqual([0, 1, 2, 3, 3])
  })

  it('đang xếp: băng chuyền chạy, khu chờ vơi dần, hàng trong thùng theo số kiện đã xếp', () => {
    expect(doorLook(bay({ state: 'loading', work: work('loading', 50, 100), cargo: 0.5 }))).toMatchObject({ belt: true, queue: 2, cargo: 6, leaves: 'open' })
    expect(doorLook(bay({ state: 'loading', work: work('loading', 1, 200), cargo: 0.005 })).cargo).toBe(1)
    expect(doorLook(bay({ state: 'loading', work: work('loading', 199, 200), cargo: 0.995 })).cargo).toBe(11)
  })

  it('kho không cho biết số thì không vẽ hàng, không vẽ băng chuyền', () => {
    expect(doorLook(bay({ state: 'loading', work: null, cargo: null }))).toMatchObject({ belt: false, queue: 0, cargo: 0 })
  })

  it('xếp đủ thì hết băng chuyền nhưng cánh thùng chỉ khép khi kho báo xếp xong', () => {
    expect(doorLook(bay({ state: 'loading', work: work('loading', 100, 100), cargo: 1 }))).toMatchObject({ belt: false, queue: 0, cargo: 12, leaves: 'open' })
    expect(doorLook(bay({ state: 'loaded', cargo: 1 }))).toMatchObject({ leaves: 'shut', truck: 'in', cargo: 12 })
  })

  it('xe rời cửa khi chuyến đang chạy hoặc đã giao', () => {
    expect(doorLook(bay({ state: 'inTransit', lamp: 'running' }))).toMatchObject({ truck: 'out', shutter: 'open', leaves: 'shut', tail: true })
    expect(doorLook(bay({ state: 'delivered', lamp: 'done' }))).toMatchObject({ truck: 'out', leaves: 'shut', lamp: 'done' })
  })
})

describe('yardLayout', () => {
  it('cửa rộng theo số cửa nhưng không cao quá sân', () => {
    const wide = yardLayout({ width: 1440, height: 640, doors: 4 })
    expect(wide.door).toBe(Math.round((640 / 7.5) * 3.4))
    expect(wide.metre).toBeCloseTo(wide.door / 3.4)
  })

  it('điện thoại: một cửa gần đầy bề ngang, luôn thấy mép cửa kế bên', () => {
    const phone = yardLayout({ width: 390, height: 800, doors: 6 })
    expect(phone.door).toBe(312)
    expect(phone.spare).toBe(1)
  })

  it('thêm cửa trống hai bên để tường không hụt khi ít chuyến', () => {
    const { door, spare } = yardLayout({ width: 1920, height: 700, doors: 1 })
    expect((spare * 2 + 1) * door).toBeGreaterThanOrEqual(1920)
  })

  it.each([
    [1440, 549, 456],
    [2560, 900, 896],
    [3440, 900, 1336],
    [1024, 440, 456],
  ])('mở cửa cuối dãy ở khung %i × %i: tường còn tới mép phải của khung', (width, height, panel) => {
    const doors = 20
    const { door, metre, floor, spare, around } = yardLayout({ width, height, doors, panel })
    const camera = openCamera({ width, height, panel, metre, floor, yardHeight: height, doorCenter: 0 })
    const wallEnd = camera.x + (spare + 0.5) * door * camera.scale
    expect(wallEnd).toBeGreaterThanOrEqual(width)
    expect(around).toBeLessThanOrEqual(spare)
    expect(camera.x + (around + 0.5) * door * camera.scale).toBeGreaterThanOrEqual(width)
  })
})

describe('doorsInView', () => {
  it('chỉ dựng cửa trong khung nhìn và mỗi bên một cửa', () => {
    expect(doorsInView({ scroll: 1000, width: 1000, door: 200, count: 24 })).toEqual({ from: 4, to: 10 })
  })

  it('không vượt hai đầu', () => {
    expect(doorsInView({ scroll: 0, width: 500, door: 200, count: 2 })).toEqual({ from: 0, to: 1 })
  })
})

describe('firstCentre và railScroll', () => {
  const layout = { door: 200, metre: 200 / 3.4, floor: -2, around: 2, spare: 2 }

  it('sân đủ chỗ thì các cửa đứng giữa khung', () => {
    expect(firstCentre({ width: 1000, door: 200, doors: 3 })).toBe(1.5)
    expect(railScroll(1.5, layout, 1000)).toBe((2 + 1.5) * 200 - 500)
  })

  it('sân tràn thì mở ở chuyến đầu tiên: máy bàn thấy một mẩu tường bên trái, điện thoại đặt cửa đầu vào giữa', () => {
    const wide = firstCentre({ width: 1000, door: 200, doors: 20 })
    expect(railScroll(wide, layout, 1000)).toBeCloseTo((2 - 0.3) * 200)
    expect(firstCentre({ width: 390, door: 235, doors: 6 })).toBe(0.5)
  })
})

describe('openCamera', () => {
  it('đưa tâm cửa về giữa phần khung không bị bảng che', () => {
    const camera = openCamera({ width: 1440, height: 640, panel: 440, metre: 75, floor: -2.7, yardHeight: 640, doorCenter: 900 })
    const x = 900 * camera.scale + camera.x
    expect(x).toBeCloseTo((1440 - 440) / 2)
    expect(camera.scale).toBeGreaterThan(1)
    expect(camera.scale).toBeLessThanOrEqual(2.3)
  })
})

describe('roadSlots', () => {
  it('đặt xe theo phần tuyến đã đi, xe sát nhau thì giãn ra và không tràn mép', () => {
    const { width, slots } = roadSlots([0.5, 0.52, 1], { width: 1000, truck: 100, gap: 180 })
    expect(width).toBe(1000)
    const [first = 0, second = 0, third = 0] = slots
    expect(first).toBeCloseTo(450)
    expect(second - first).toBeCloseTo(180)
    expect(third - second).toBeGreaterThanOrEqual(180)
    expect(third + 100).toBeLessThanOrEqual(1000)
  })

  it('nhiều xe hơn bề ngang thì dải dài ra để cuộn', () => {
    expect(roadSlots([0.1, 0.2, 0.3], { width: 390, truck: 100, gap: 180 }).width).toBe(560)
  })
})

describe('dayLight', () => {
  it('đổi ánh sáng theo giờ Việt Nam', () => {
    expect(['2026-09-14T20:00:00Z', '2026-09-14T23:30:00Z', '2026-09-14T05:00:00Z', '2026-09-14T10:30:00Z', '2026-09-14T14:00:00Z'].map((iso) => dayLight(new Date(iso)))).toEqual([
      'night', 'gold', 'day', 'gold', 'night',
    ])
  })
})
