import { describe, expect, it } from 'vitest'
import { SPEC_TRUCK_6M } from '@/domain/fixtures/spec-samples'
import { driveDress } from '@/features/viewer3d/drive/drive-quality'
import { lightGeometry } from '@/features/viewer3d/drive/light-geometry'
import { roadStrip } from '@/features/viewer3d/drive/road-geometry'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'

/** Cảnh nghỉ nặng nhất ở bậc thấp, 1.000 kiện, đo ngày 24/12/2026 trên 11 kiểu xe. Đo lại (tăng) thì sửa số này. */
const AT_REST = 31_398
/** Vỏ viền của một kiện là một hộp. */
const HULL = 12
/** Mỗi cột mốc là hai tam giác; nhiều nhất hai cột cùng hiện (điểm vừa rời và điểm đang tới). */
const MARKS = 4

const vehicles = [
  ['thùng 6 m', SPEC_TRUCK_6M],
  ['van nhỏ', { ...SPEC_TRUCK_6M, innerLengthCm: 210, innerWidthCm: 140, innerHeightCm: 125, maxPayloadKg: 700 }],
  ['ba trục', { ...SPEC_TRUCK_6M, innerLengthCm: 960, innerHeightCm: 250, maxPayloadKg: 15_000 }],
] as const

describe('ngân sách tam giác ở bậc thấp lúc xe vào cua hay phanh', () => {
  const road = roadStrip().index.length / 3
  it.each(vehicles)('%s: 680 kiện mang viền vẫn dưới 50.000, cả 1.000 kiện dưới 54.000', (_name, vehicle) => {
    const lights = lightGeometry(truckLayout(vehicle)).index.length / 3
    const drive = AT_REST + road + lights + MARKS
    expect(drive + 680 * HULL).toBeLessThanOrEqual(50_000)
    expect(drive + 1000 * HULL).toBeLessThanOrEqual(54_000)
  })

  it('đường xe chạy dưới 1.500 tam giác và bậc thấp không vẽ cây, nhà, khói', () => {
    expect(road).toBeLessThan(1500)
    expect(driveDress('low', 0)).toMatchObject({ scenery: 0, smoke: false })
  })
})
