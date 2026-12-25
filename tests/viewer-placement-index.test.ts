import { describe, expect, it } from 'vitest'
import { createBenchmarkInput } from '@/features/viewer3d/benchmark.mock'
import { placementAtStep, placementById } from '@/features/viewer3d/placement-index'
import { adaptResult } from '@/features/viewer3d/scene-input'

const input = createBenchmarkInput(1_000)
const { placements } = adaptResult({ trip: input.trip, revision: input })

describe('tra kiện theo mã và theo bước', () => {
  it('cho đúng kiện mà `find` cho, với mọi kiện của phương án 1.000 kiện', () => {
    expect(placements).toHaveLength(1_000)
    for (const { id, step } of placements) {
      expect(placementById(placements, id)).toBe(placements.find((p) => p.id === id))
      expect(placementAtStep(placements, step)).toBe(placements.find((p) => p.step === step))
    }
  })

  it('mã lạ, bước lạ và không có mã thì không có kiện nào', () => {
    expect(placementById(placements, 'KHONG-CO')).toBeUndefined()
    expect(placementById(placements, null)).toBeUndefined()
    expect(placementById(placements, undefined)).toBeUndefined()
    expect(placementAtStep(placements, 0)).toBeUndefined()
    expect(placementAtStep(placements, 1_001)).toBeUndefined()
  })

  it('trùng mã hay trùng bước thì lấy kiện đứng trước, như `find`', () => {
    const twice = [{ id: 'A', step: 1, n: 1 }, { id: 'A', step: 1, n: 2 }, { id: 'B', step: 2, n: 3 }]
    expect(placementById(twice, 'A')).toBe(twice[0])
    expect(placementAtStep(twice, 1)).toBe(twice[0])
  })

  it('mảng mới (chỉnh tay, đổi phương án) là một bảng tra mới', () => {
    const moved = placements.map((p, index) => index === 0 ? { ...p, step: 5_000 } : p)
    expect(placementAtStep(moved, 5_000)).toBe(moved[0])
    expect(placementById(moved, moved[0]!.id)).toBe(moved[0])
    expect(placementAtStep(placements, 5_000)).toBeUndefined()
  })
})
