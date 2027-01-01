import { describe, expect, it } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import type { LoadPlacement, LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { createMockDb } from '@/lib/mock-db'
import { serverDockPlans, storeDockPlans } from './dock-plans'

const vehicle = { innerLengthCm: 600, innerWidthCm: 200, innerHeightCm: 200 } as VehicleConfig
const box = (x: number) => ({ x, y: 0, z: 0, lengthCm: 100, widthCm: 100, heightCm: 100, stopSequence: 1 }) as LoadPlacement
const plan = (id: string, label: 'A' | 'B' | 'C', extra: Partial<LoadPlan> = {}) => ({
  id, label, jobId: 'job-1', planType: 'GON_NHAT', approved: false, stale: false, volumePercent: 61.5, placements: [box(0), box(100)], unplaced: [], ...extra,
}) as LoadPlan

describe('serverDockPlans', () => {
  it('chưa chạy tối ưu lần nào thì nói chưa có phương án', () => {
    expect(serverDockPlans([], new Map())).toEqual({ fact: 'none', runId: null, plans: [] })
  })

  it('phương án chờ duyệt: đủ tên, mục tiêu, số kiện và hình dựng từ chỗ xếp thật', () => {
    const unplaced = [{}] as unknown as LoadPlan['unplaced']
    const { fact, runId, plans } = serverDockPlans([plan('1', 'A', { unplaced }), plan('2', 'B')], new Map([['1', vehicle]]))
    expect([fact, runId]).toEqual(['ready', 'job-1'])
    expect(plans[0]).toMatchObject({ id: '1', label: 'A', objective: 'GON_NHAT', placed: 2, total: 3, volumePercent: 61.5, approved: false, isMockResult: false })
    expect(plans[0]?.thumbnail?.boxes).toHaveLength(2)
    expect(plans[1]?.thumbnail).toBeNull()
  })

  it('đã duyệt và còn dùng được thì cửa biết là đã duyệt', () => {
    expect(serverDockPlans([plan('1', 'A'), plan('2', 'B', { approved: true })], new Map()).fact).toBe('approved')
  })

  it('đổi xe hay đổi hàng sau khi tối ưu: phương án không còn dùng được, kể cả bản đã duyệt', () => {
    expect(serverDockPlans([plan('1', 'A', { stale: true, approved: true })], new Map()).fact).toBe('stale')
  })
})

describe('storeDockPlans', () => {
  it('mỗi tên phương án một bản, bản đã duyệt thay bản gốc của nó, mang dấu kết quả mô phỏng', async () => {
    const db = createMockDb()
    const [trip, revisions] = await Promise.all([db.getTrip('TRIP-2026-0914'), db.listRevisions('TRIP-2026-0914')])
    const { fact, runId, plans } = storeDockPlans({ trip, revisions })
    expect(fact).toBe('approved')
    expect(runId).toBe(revisions.find((revision) => revision.approvedAt)?.runId)
    expect(plans.map(({ label }) => label)).toEqual([...new Set(plans.map(({ label }) => label))])
    expect(plans.filter(({ approved }) => approved)).toHaveLength(1)
    expect(plans.every(({ isMockResult }) => isMockResult)).toBe(true)
    // Hình lấy mọi kiện, không cắt ở trần của ảnh thu nhỏ: cảnh tự quyết vẽ bao nhiêu
    expect(plans[0]?.thumbnail?.boxes).toHaveLength(plans[0]?.placed ?? -1)
  })

  it('chuyến chưa lưu phương án nào', async () => {
    const trip = await createMockDb().getTrip('TRIP-2026-0914')
    expect(storeDockPlans({ trip, revisions: [] })).toEqual({ fact: 'none', runId: null, plans: [] })
  })
})
