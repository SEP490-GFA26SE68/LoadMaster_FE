import { describe, expect, test } from 'vitest'
import type { PlanRestraint } from '@/domain/plan-metrics'
import { createDriveSemantics, warnedIds } from '@/features/viewer3d/drive/drive-semantics'
import type { DriveLeg, DriveSnapshot, DriveStop } from '@/features/viewer3d/drive/drive-types'
import type { ScenePlacement } from '@/features/viewer3d/scene-types'

const box = (id: string, stop: number) => ({ id, stop }) as ScenePlacement
const placements = [box('a1', 1), box('a2', 1), box('b1', 2), box('b2', 2), box('c1', 3)]
const stop = (stopIndex: number, order: string[], movedIds: string[] = []): DriveStop =>
  ({ stopIndex, stopNumber: stopIndex + 1, stopName: `Điểm ${stopIndex + 1}`, order, movedIds, stuckIds: [] })
const stops = [stop(0, ['a1', 'a2'], ['c1']), stop(1, ['b1', 'b2']), stop(2, ['c1'])]
const at = (phase: DriveSnapshot['phase'], stopIndex: number, unloaded = 0): DriveSnapshot => ({ status: 'running', phase, stopIndex, unloaded })
const leg = (packages: PlanRestraint['packages']) => ({ restraint: { packages } }) as DriveLeg
const risky = leg([
  { packageInstanceId: 'b1', tipsWhen: ['CORNERING'], slidesWhen: [] },
  { packageInstanceId: 'c1', tipsWhen: [], slidesWhen: ['BRAKING', 'CORNERING'] },
])
const shown = (s: ReturnType<ReturnType<typeof createDriveSemantics>>) =>
  [...s.appearanceById].filter(([, a]) => a.visibility === 'opaque').map(([id]) => id)
const marked = (s: ReturnType<ReturnType<typeof createDriveSemantics>>) =>
  [...s.appearanceById].filter(([, a]) => a.tone === 'restraint').map(([id]) => id)

describe('kiện dễ đổ, dễ trượt theo tình huống', () => {
  test('chỉ lấy kiện có đúng tình huống đang diễn ra', () => {
    expect([...warnedIds(risky, 'CORNERING')]).toEqual(['b1', 'c1'])
    expect([...warnedIds(risky, 'BRAKING')]).toEqual(['c1'])
  })
  test('không trong khúc cua hay cú phanh, hoặc chặng chưa có số: không kiện nào', () => {
    expect(warnedIds(risky, null).size).toBe(0)
    expect(warnedIds(null, 'BRAKING').size).toBe(0)
    expect(warnedIds({ restraint: null } as DriveLeg, 'BRAKING').size).toBe(0)
  })
})

describe('hàng trên xe ở từng khoảnh khắc', () => {
  const view = createDriveSemantics(placements, stops)

  test('rời kho: đủ kiện, không viền nào', () => {
    const start = view(at('depart', 0), warnedIds(risky, null))
    expect(shown(start)).toEqual(['a1', 'a2', 'b1', 'b2', 'c1'])
    expect(marked(start)).toEqual([])
    expect(start.massPlacements).toHaveLength(5)
  })

  test('số viền đúng bằng số kiện cảnh báo', () => {
    const warned = warnedIds(risky, 'CORNERING')
    expect(marked(view(at('corner', 0), warned))).toEqual([...warned])
  })

  test('đang dỡ điểm 1: kiện đã ra và kiện chắn không còn trên xe', () => {
    const unloading = view(at('unload', 0, 1), warnedIds(null, null))
    expect(shown(unloading)).toEqual(['a2', 'b1', 'b2'])
    expect(unloading.massPlacements.map((p) => p.id)).toEqual(['a2', 'b1', 'b2'])
  })

  test('kiện chắn chỉ hiện lại khi đã đặt xong', () => {
    expect(shown(view(at('clear', 0, 0), warnedIds(null, null)))).not.toContain('c1')
    expect(shown(view(at('restore', 0, 2), warnedIds(null, null)))).toEqual(['b1', 'b2'])
    expect(shown(view(at('settle', 0, 2), warnedIds(null, null)))).toEqual(['b1', 'b2', 'c1'])
  })

  test('hàng của điểm trước không quay lại, hết chuyến thì thùng trống', () => {
    expect(shown(view(at('cruise', 1), warnedIds(null, null)))).toEqual(['b1', 'b2', 'c1'])
    expect(shown(view(at('finish', 2, 1), warnedIds(null, null)))).toEqual([])
  })

  test('kiện đã dỡ không bao giờ mang viền', () => {
    expect(marked(view(at('corner', 2), new Set(['a1', 'b1', 'c1'])))).toEqual(['c1'])
  })

  test('đoạn đổi mà hàng không đổi thì trả lại đúng đối tượng cũ', () => {
    const none = warnedIds(null, null)
    expect(view(at('straight', 1), none)).toBe(view(at('depart', 1), none))
    expect(view(at('corner', 1), warnedIds(risky, 'CORNERING'))).not.toBe(view(at('depart', 1), none))
  })
})
