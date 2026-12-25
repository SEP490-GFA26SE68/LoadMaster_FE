import { expect, test } from 'vitest'
import { HANDLING_CLASSES } from '@/domain/models'
import { PACKAGING_KINDS } from '@/types/packaging-kind'
import { createBenchmarkInput } from './benchmark.mock'
import { BENCHMARK_COUNTS } from './benchmark-url'
import { adaptResult } from './scene-input'

test.each(BENCHMARK_COUNTS)('fixture %i kiện có đủ các loại bao bì, kiện chưa khai và năm loại hàng, ở mọi điểm giao', (count) => {
  const input = createBenchmarkInput(count, 4)
  const scene = adaptResult({ trip: input.trip, revision: input, packaging: input.packaging })
  for (const stop of [1, 2, 3, 4]) {
    const cargo = scene.placements.filter((placement) => placement.stop === stop)
    expect(new Set(cargo.map((placement) => placement.packaging))).toEqual(new Set([...PACKAGING_KINDS, undefined]))
    expect(new Set(cargo.map((placement) => placement.handlingClass))).toEqual(new Set(HANDLING_CLASSES))
  }
})

test('kiện giữ thẳng đứng của fixture được đặt đúng hướng, và kiện đầu lẫn kiện cuối vẫn xoay được mọi hướng', () => {
  const { request, result } = createBenchmarkInput(1000)
  const upright = result.placements.filter((_, index) => request.packages[index]!.keepUpright)
  expect(upright.length).toBeGreaterThan(100)
  expect(new Set(upright.map((placement) => placement.orientation))).toEqual(new Set(['WLH']))
  expect([request.packages[0]!.keepUpright, request.packages.at(-1)!.keepUpright]).toEqual([false, false])
})
