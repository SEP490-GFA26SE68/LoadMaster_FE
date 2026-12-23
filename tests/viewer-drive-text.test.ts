import { describe, expect, it } from 'vitest'
import { arrivalMarks, cargoAboard, packagesLeft, totalPackages } from '@/features/viewer3d/drive/drive-progress'
import { announcement, phaseSentence } from '@/features/viewer3d/drive/drive-text'
import type { DrivePhase, DriveSnapshot, DriveStop } from '@/features/viewer3d/drive/drive-types'
import { createTranslator } from '@/lib/i18n'

const t = createTranslator('vi')
const stop = (stopNumber: number, stopName: string, count: number, movedIds: string[] = []): DriveStop => ({
  stopIndex: stopNumber - 1, stopNumber, stopName, order: Array.from({ length: count }, (_, i) => `${stopNumber}-${i}`), movedIds, stuckIds: [],
})
const stops = [stop(1, 'Biên Hoà', 3), stop(2, 'Thủ Đức', 6, ['x', 'y'])]
const at = (phase: DrivePhase, stopIndex: number, unloaded = 0): DriveSnapshot => ({ status: 'running', phase, stopIndex, unloaded })

describe('số kiện trên xe', () => {
  it('đếm lúc rời kho, giữa lúc dỡ, trên đường tới điểm sau và lúc giao xong', () => {
    expect(totalPackages(stops)).toBe(9)
    expect(packagesLeft(stops, at('cruise', 0))).toBe(9)
    expect(packagesLeft(stops, at('unload', 0, 2))).toBe(7)
    expect(packagesLeft(stops, at('cruise', 1))).toBe(6)
    expect(packagesLeft(stops, at('finish', 1, 6))).toBe(0)
  })
  it('trọng tâm hàng tính trên đúng những kiện còn ở trên xe', () => {
    const placements = stops.flatMap(({ order }) => order.map((id) => ({ id }))) as never
    expect(cargoAboard(placements, stops, at('cruise', 0))).toHaveLength(9)
    expect(cargoAboard(placements, stops, at('unload', 1, 4)).map(({ id }) => id)).toEqual(['2-4', '2-5'])
  })
  it('mốc của mỗi điểm là lúc xe dừng mở cửa', () => {
    const span = (phase: DrivePhase, stopIndex: number, from: number, to: number) => ({ phase, stopIndex, from, to })
    expect(arrivalMarks({ durationMs: 200, spans: [span('cruise', 0, 0, 50), span('open', 0, 50, 60), span('cruise', 1, 60, 150), span('open', 1, 150, 200)] })).toEqual([0.25, 0.75])
  })
})

describe('câu trên thanh chạy', () => {
  it('nói xe đang làm gì ở từng pha', () => {
    expect(phaseSentence(t, at('shut', 0), stops)).toBe(t('plannerDrive.phase.depart'))
    expect(phaseSentence(t, at('cruise', 0), stops)).toBe(t('plannerDrive.phase.toStop', { number: 1, name: 'Biên Hoà' }))
    expect(phaseSentence(t, at('depart', 1), stops)).toBe(t('plannerDrive.phase.toStop', { number: 2, name: 'Thủ Đức' }))
    expect(phaseSentence(t, at('unload', 1, 4), stops)).toBe(t('plannerDrive.phase.unload', { done: 4, total: 6 }))
    expect(phaseSentence(t, at('restore', 1, 6), stops)).toBe(t('plannerDrive.phase.restore', { count: 2 }))
    expect(phaseSentence(t, at('finish', 1, 6), stops)).toBe(t('plannerDrive.phase.done'))
  })
  it('vào cua và phanh là phép thử, nên là câu "Nếu …"', () => {
    expect(phaseSentence(t, at('corner', 0), stops)).toMatch(/^Nếu /)
    expect(phaseSentence(t, at('brake', 0), stops)).toMatch(/^Nếu /)
  })
})

it('trình đọc màn hình nghe đúng năm câu trong một chuyến hai điểm', () => {
  const trip = [at('shut', 0), at('depart', 0), at('cruise', 0), at('corner', 0), at('straight', 0), at('brake', 0), at('open', 0), at('unload', 0, 1), at('unload', 0, 3), at('settle', 0, 3),
    at('shut', 1), at('depart', 1), at('cruise', 1), at('brake', 1), at('open', 1), at('clear', 1), at('unload', 1, 6), at('restore', 1, 6), at('settle', 1, 6), at('finish', 1, 6)]
  const heard = trip.map((snapshot) => announcement(t, snapshot, stops)).filter((line, index, all) => line !== all[index - 1])
  expect(heard).toEqual([
    t('plannerDrive.announce.depart', { count: 9, number: 1, name: 'Biên Hoà' }),
    t('plannerDrive.announce.arrive', { number: 1, name: 'Biên Hoà', count: 3 }),
    t('plannerDrive.announce.left', { count: 6 }),
    t('plannerDrive.announce.arrive', { number: 2, name: 'Thủ Đức', count: 6 }),
    t('plannerDrive.announce.done', { count: 2 }),
  ])
})
