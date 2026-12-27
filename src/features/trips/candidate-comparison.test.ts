import { expect, test } from 'vitest'
import { createMockDb, type MockDb } from '@/lib/mock-db'
import { candidateCards } from './candidate-comparison'

/** Seam: thẻ so sánh dựng từ lần chạy và revision của kho seed (ngày neo 14/09/2026). */
async function cardsOf(db: MockDb, tripId: string, runId: string) {
  const [trip, runs, revisions] = await Promise.all([db.getTrip(tripId), db.listOptimizationRuns(tripId), db.listRevisions(tripId)])
  const run = runs.find((item) => item.id === runId)
  if (run === undefined) throw new Error(`Không có lần chạy ${runId}`)
  return candidateCards(trip, run, revisions)
}

test('the run of the sample trip gives cards A, B, C with the metrics of each revision', async () => {
  const cards = await cardsOf(createMockDb(), 'TRIP-2026-0914', 'RUN-002')
  expect(cards.map((card) => ({
    id: card.id, label: card.label, objective: card.objective, placed: card.placedCount, unplaced: card.unplacedCount,
    length: card.metrics?.usedLengthCm, overlap: card.metrics?.stopOverlapCm, weightHeight: card.metrics?.weightHeightKgCm,
    axles: [card.metrics?.reference.frontAxleKg, card.metrics?.reference.rearAxleKg],
    mock: card.isMockResult, stale: card.stale, approvedAs: card.approvedAs,
  }))).toStrictEqual([
    { id: 'REV-001-A', label: 'A', objective: 'GON_NHAT', placed: 132, unplaced: 0, length: 670, overlap: 160, weightHeight: 347_700, axles: [4887.04, 6656.96], mock: true, stale: false, approvedAs: [] },
    // the seed approved the plan grouped by stop
    { id: 'REV-001', label: 'B', objective: 'GOM_DIEM_GIAO', placed: 132, unplaced: 0, length: 690, overlap: 0, weightHeight: 347_700, axles: [4621.97, 6922.03], mock: true, stale: false, approvedAs: ['REV-002'] },
    { id: 'REV-001-C', label: 'C', objective: 'VUNG_NHAT', placed: 132, unplaced: 0, length: 670, overlap: 160, weightHeight: 331_125, axles: [4868.26, 6675.74], mock: true, stale: false, approvedAs: [] },
  ])
})

test('a vehicle without axles has no axle loads, and a run can give two plans', async () => {
  // TRIP-013 chạy trên "Truck 6m" của Spec — xe mẫu duy nhất không khai trục; gom theo điểm giao trùng cách xếp gọn nhất nên chỉ còn hai phương án
  const db = createMockDb()
  const [run] = await db.listOptimizationRuns('TRIP-013')
  const cards = await cardsOf(db, 'TRIP-013', run?.id ?? '')
  expect(cards.map(({ label, objective, metrics }) => [label, objective, metrics?.reference.frontAxleKg, metrics?.reference.rearAxleKg])).toStrictEqual([
    ['A', 'GON_NHAT', null, null],
    ['B', 'VUNG_NHAT', null, null],
  ])
  // chuyến đã sửa kiện sau khi duyệt: mọi phương án lỗi thời
  expect(cards.map(({ stale }) => stale)).toStrictEqual([true, true])
})

test('a run whose revisions are gone, or a failed run, gives no cards', async () => {
  const db = createMockDb()
  const trip = await db.getTrip('TRIP-2026-0914')
  expect(candidateCards(trip, { plans: [{ objective: 'GON_NHAT', label: 'A', revisionId: 'REV-404', jobId: 'x', placedCount: 0, unplacedCount: 0, volumeUtilizationPercent: 0 }] }, [])).toStrictEqual([])
  expect(candidateCards(trip, {}, await db.listRevisions(trip.id))).toStrictEqual([])
})
