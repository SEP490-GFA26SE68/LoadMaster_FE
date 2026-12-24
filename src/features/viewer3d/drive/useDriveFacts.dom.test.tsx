import { act, renderHook } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { benchmarkScene } from '@/test/scene'
import type { DriveKit } from './drive-chunk'
import { legFacts } from './drive-facts'
import type { FactsRequest, FactsResponse } from './drive-facts-protocol'
import { createDriveRun } from './drive-run'
import type { DriveRun } from './drive-types'
import { useDriveFacts } from './useDriveFacts'

/** Số của các chặng về tới React: chặng 1 cho xe lăn bánh, mỗi lượt trả lời một lần vẽ lại, đổi chuyến hay thoát thì thôi. */

const model = benchmarkScene(132, 4)
const newRun = () => createDriveRun({ model, placements: model.placements, still: false })!
const legsOf = (run: DriveRun) => run.stops.map((_stop, index) => legFacts(run.cargo, run.stops, index))

/** Gói tải lười giả: giữ lại lời gọi tính số để test tự trả lời. */
function fakeKit() {
  const calls: { request: FactsRequest; onLegs: (response: FactsResponse) => void; cancel: ReturnType<typeof vi.fn> }[] = []
  const computeLegs = (request: FactsRequest, onLegs: (response: FactsResponse) => void) => {
    const cancel = vi.fn()
    calls.push({ request, onLegs, cancel })
    return cancel
  }
  return { kit: { computeLegs } as unknown as DriveKit, calls }
}

test('chặng 1 có số thì xe được lăn bánh; các chặng sau về một lượt, chỉ thêm một lần vẽ lại', () => {
  const { kit, calls } = fakeKit()
  const run = newRun()
  const factsReady = vi.spyOn(run.controls, 'factsReady')
  let renders = 0
  const { result } = renderHook(() => { renders += 1; return useDriveFacts(kit, run) })
  // Chỉ dữ liệu trơn sang luồng phụ, không có phần điều khiển
  expect(Object.keys(calls[0]!.request).sort()).toEqual(['cargo', 'stops'])
  expect(factsReady).not.toHaveBeenCalled()

  const legs = legsOf(run)
  const before = renders
  act(() => calls[0]!.onLegs({ from: 0, legs: [legs[0]!] }))
  expect(result.current).toEqual([legs[0], null, null, null])
  expect(factsReady).toHaveBeenCalledTimes(1)
  act(() => calls[0]!.onLegs({ from: 1, legs: legs.slice(1) }))
  expect(result.current).toEqual(legs)
  expect(factsReady).toHaveBeenCalledTimes(1)
  expect(renders - before).toBe(2)
})

test('đổi chuyến thì thôi tính chuyến cũ và không hiện số của nó; gỡ ra cũng thôi', () => {
  const { kit, calls } = fakeKit()
  const [first, second] = [newRun(), newRun()]
  const { result, rerender, unmount } = renderHook(({ run }) => useDriveFacts(kit, run), { initialProps: { run: first } })
  act(() => calls[0]!.onLegs({ from: 0, legs: [legsOf(first)[0]!] }))
  rerender({ run: second })
  expect(calls[0]!.cancel).toHaveBeenCalledTimes(1)
  expect(result.current).toEqual([])
  unmount()
  expect(calls[1]!.cancel).toHaveBeenCalledTimes(1)
})
