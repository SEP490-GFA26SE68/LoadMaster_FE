import { describe, expect, it } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import { DOCK_MIN_FLOOR, dockGeometry, dockLayout, type DockSlab } from '@/features/viewer3d/scene/dock-geometry'
import { groundFootprintOf } from '@/features/viewer3d/scene/ground-footprint'
import { GROUND_DROP } from '@/features/viewer3d/scene/ground-plane'
import { createMockDb } from '@/lib/mock-db'

const base = (await createMockDb().listVehicles())[0]!
const truck: VehicleConfig = { ...base, innerLengthCm: 620, innerWidthCm: 230, innerHeightCm: 230, maxPayloadKg: 7000, axles: undefined }
const slabs = (l: ReturnType<typeof dockLayout>) => [l.dock, l.plate, ...l.bumpers].filter((s): s is DockSlab => s !== null)

describe('bến xếp hàng', () => {
  it('xe tải có bệ dock, tấm nối và hai đệm, tất cả sau cửa thùng và dưới mặt sàn', () => {
    const layout = dockLayout(truck, 'TRUCK_BOX')
    expect(slabs(layout)).toHaveLength(4)
    for (const { x, y } of slabs(layout)) {
      expect(x[0]).toBeGreaterThan(6.2)
      expect(y[1]).toBeLessThan(0)
    }
  })

  it('bệ không chạm thân xe', () => {
    expect(dockLayout(truck, 'TRUCK_BOX').dock!.x[0]).toBeGreaterThan(groundFootprintOf(truck, 'TRUCK_BOX').x1)
  })

  it('van sàn thấp: chỉ còn nền và vạch', () => {
    const van = { ...truck, innerLengthCm: 220, innerWidthCm: 150, innerHeightCm: 130, maxPayloadKg: 700 }
    expect(-groundFootprintOf(van, 'VAN_MINI_HOOD').groundY).toBeLessThan(DOCK_MIN_FLOOR)
    const layout = dockLayout(van, 'VAN_MINI_HOOD')
    expect(slabs(layout)).toHaveLength(0)
    expect(layout.lines).toHaveLength(3)
  })

  it('vạch nằm trọn trên nền, ngoài thân xe, dưới lớp bóng tiếp xúc', () => {
    const layout = dockLayout(truck, 'TRUCK_BOX'), body = groundFootprintOf(truck, 'TRUCK_BOX')
    for (const { x, z } of layout.lines) {
      expect(x[0]).toBeGreaterThanOrEqual(layout.pad.x[0])
      expect(x[1]).toBeLessThanOrEqual(layout.pad.x[1])
      expect(z[0]).toBeGreaterThanOrEqual(layout.pad.z[0])
      expect(z[1]).toBeLessThanOrEqual(layout.pad.z[1])
      const beside = z[1] <= body.centerZ - body.halfWidth || z[0] >= body.centerZ + body.halfWidth
      expect(beside || x[1] <= body.x0).toBe(true)
    }
    expect(layout.lineY).toBeGreaterThan(layout.pad.y)
    expect(layout.lineY).toBeLessThan(body.groundY - GROUND_DROP)
  })

  it('không đỉnh nào lọt vào lòng thùng, và cả bến dưới 200 tam giác', () => {
    const position = dockGeometry(dockLayout(truck, 'TRUCK_BOX')).getAttribute('position')
    expect(position.count / 3).toBeLessThan(200)
    for (let i = 0; i < position.count; i++) expect(position.getY(i)).toBeLessThan(0)
  })
})
