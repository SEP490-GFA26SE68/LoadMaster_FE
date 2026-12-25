import { describe, expect, test } from 'vitest'
import { stopCompletions, stopsLoadedAt } from '@/features/viewer3d/operations/stop-complete'

/** Kiện xếp lần lượt từ bước 1, mỗi số là điểm giao của kiện ở bước đó. */
const cargo = (...stops: number[]) => stops.map((stop, index) => ({ step: index + 1, stop }))

describe('stops finished while the truck is being loaded', () => {
  test('a stop is finished by its last package, and stops come in the order they finish', () => {
    expect(stopCompletions(cargo(3, 3, 2, 2, 2, 1))).toEqual([
      { step: 2, stopNumber: 3 }, { step: 5, stopNumber: 2 }, { step: 6, stopNumber: 1 },
    ])
  })

  test('one package slipped in later keeps its stop open until then', () => {
    expect(stopCompletions(cargo(2, 2, 1, 2))).toEqual([{ step: 3, stopNumber: 1 }, { step: 4, stopNumber: 2 }])
  })

  test('the order packages are listed in does not matter, and an empty truck finishes nothing', () => {
    expect(stopCompletions([...cargo(3, 3, 2, 1)].reverse())).toEqual(stopCompletions(cargo(3, 3, 2, 1)))
    expect(stopCompletions([])).toEqual([])
  })

  test('at a given step only the stops whose last package is in count as loaded', () => {
    const completions = stopCompletions(cargo(3, 3, 2, 2, 1))
    expect(stopsLoadedAt(completions, 1)).toEqual([])
    expect(stopsLoadedAt(completions, 2)).toEqual([3])
    expect(stopsLoadedAt(completions, 3)).toEqual([3])
    expect(stopsLoadedAt(completions, 5)).toEqual([3, 2, 1])
  })
})
