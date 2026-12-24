import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { BenchmarkCount, BenchmarkStopCount } from '@/features/viewer3d/benchmark.mock'
import { benchmarkScene } from '@/test/scene'
import { driveCargo } from '@/features/viewer3d/drive/drive-cargo'
import { driveStops, legFacts } from '@/features/viewer3d/drive/drive-facts'
import { computeLegs, type FactsWorker } from '@/features/viewer3d/drive/drive-facts-client'
import { answerFacts, type FactsRequest, type FactsResponse } from '@/features/viewer3d/drive/drive-facts-protocol'
import type { DriveLeg } from '@/features/viewer3d/drive/drive-types'

/** Số của các chặng tính ở luồng phụ: cùng kết quả với luồng chính, chặng 1 về trước, và luồng phụ luôn được đóng. */

function requestOf(packages: BenchmarkCount, stopCount: BenchmarkStopCount): FactsRequest {
  const model = benchmarkScene(packages, stopCount)
  const cargo = driveCargo(model, model.placements)
  return { cargo, stops: driveStops(cargo) }
}
const small = requestOf(132, 4)
const direct = ({ cargo, stops }: FactsRequest) => stops.map((_stop, index) => legFacts(cargo, stops, index))

/** Luồng phụ giả: giữ yêu cầu lại để test tự quyết lúc nào trả lời, trả lời bao nhiêu. */
function fakeWorker() {
  const sent: FactsRequest[] = []
  const worker: FactsWorker = { onmessage: null, onerror: null, postMessage: (request) => { sent.push(structuredClone(request)) }, terminate: vi.fn() }
  const answer = (count = Infinity) => {
    let posted = 0
    answerFacts(sent[0]!, (response) => { if (posted++ < count) worker.onmessage?.({ data: structuredClone(response) }) })
  }
  return { worker, sent, answer, crash: () => worker.onerror?.({}) }
}

/** Gom kết quả như `useDriveFacts` làm. */
function collect() {
  const legs: (DriveLeg | undefined)[] = []
  const batches: number[] = []
  return { legs, batches, onLegs: ({ from, legs: done }: FactsResponse) => { batches.push(from); done.forEach((leg, at) => { legs[from + at] = leg }) } }
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('trả lời của luồng phụ', () => {
  test('chặng 1 đi riêng và đi trước, các chặng sau một lần', () => {
    const responses: FactsResponse[] = []
    answerFacts(small, (response) => responses.push(response))
    expect(responses.map(({ from, legs }) => [from, legs.length])).toEqual([[0, 1], [1, 3]])
  })
  test('chuyến một điểm chỉ có một trả lời', () => {
    const responses: FactsResponse[] = []
    answerFacts(requestOf(132, 1), (response) => responses.push(response))
    expect(responses).toHaveLength(1)
  })
  test('1.000 kiện, 8 điểm: qua một lần sao chép giữa hai luồng vẫn ra đúng số của luồng chính', () => {
    const request = requestOf(1000, 8)
    const { legs, onLegs } = collect()
    answerFacts(structuredClone(request), (response) => onLegs(structuredClone(response)))
    expect(legs).toHaveLength(8)
    expect(legs).toEqual(direct(request))
  })
})

describe('gọi luồng phụ', () => {
  test('nhận đủ các chặng rồi đóng luồng phụ', () => {
    const { worker, sent, answer } = fakeWorker()
    const { legs, batches, onLegs } = collect()
    computeLegs(small, onLegs, () => worker)
    expect(sent).toHaveLength(1)
    answer(1)
    expect(batches).toEqual([0])
    expect(worker.terminate).not.toHaveBeenCalled()
    answer()
    expect(legs).toEqual(direct(small))
    expect(worker.terminate).toHaveBeenCalledTimes(1)
  })

  test('thoát giữa chừng: đóng luồng phụ, không báo gì thêm', () => {
    const { worker, answer, crash } = fakeWorker()
    const { batches, onLegs } = collect()
    const cancel = computeLegs(small, onLegs, () => worker)
    cancel()
    expect(worker.terminate).toHaveBeenCalledTimes(1)
    answer()
    crash()
    vi.runAllTimers()
    expect(batches).toEqual([])
    expect(worker.terminate).toHaveBeenCalledTimes(1)
  })

  test('luồng phụ hỏng giữa chừng: đóng lại, các chặng còn thiếu tính ở luồng gọi', () => {
    const { worker, answer, crash } = fakeWorker()
    const { legs, batches, onLegs } = collect()
    computeLegs(small, onLegs, () => worker)
    answer(1)
    crash()
    expect(worker.terminate).toHaveBeenCalledTimes(1)
    vi.runAllTimers()
    expect(batches).toEqual([0, 1])
    expect(legs).toEqual(direct(small))
  })

  test('hàng của phương án không sao chép sang luồng phụ được: đóng luồng phụ, tính ở luồng gọi', () => {
    const { worker } = fakeWorker()
    const { legs, onLegs } = collect()
    computeLegs(small, onLegs, () => ({ ...worker, postMessage: () => { throw new DOMException('không sao chép được', 'DataCloneError') } }))
    expect(worker.terminate).toHaveBeenCalledTimes(1)
    vi.runAllTimers()
    expect(legs).toEqual(direct(small))
  })

  test.each([
    ['trình duyệt không có Worker', () => null],
    ['không mở được luồng phụ', () => { throw new Error('bị chặn') }],
  ])('%s: tính ở luồng gọi, mỗi chặng một tác vụ, không chặn lúc bấm', (_name, createWorker) => {
    const { legs, batches, onLegs } = collect()
    computeLegs(small, onLegs, createWorker)
    expect(batches).toEqual([])
    vi.advanceTimersByTime(0)
    expect(batches).toEqual([0])
    vi.runAllTimers()
    expect(batches).toEqual([0, 1])
    expect(legs).toEqual(direct(small))
  })

  test('thoát lúc đang tính ở luồng gọi thì thôi tính', () => {
    const { batches, onLegs } = collect()
    const cancel = computeLegs(small, onLegs, () => null)
    vi.advanceTimersByTime(0)
    cancel()
    vi.runAllTimers()
    expect(batches).toEqual([0])
  })
})
