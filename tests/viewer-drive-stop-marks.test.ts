import { describe, expect, test } from 'vitest'
import { driveMotion, driveTimeline, spanAt, stopTravel } from '@/features/viewer3d/drive/drive-timeline'
import { MARK, markAhead, markOpacity } from '@/features/viewer3d/drive/stop-marks'

const timeline = driveTimeline([{ packages: 6, moved: 0 }, { packages: 6, moved: 0 }, { packages: 6, moved: 0 }])
const PIVOT_X = 2, LENGTH = 6
const spans = (phase: string) => timeline.spans.filter((span) => span.phase === phase)
const at = (ms: number, stop: number) => {
  const ahead = markAhead(PIVOT_X, LENGTH, stopTravel(timeline, stop), driveMotion(timeline, ms).travelM)
  return { ahead, opacity: markOpacity(spanAt(timeline, ms), ms, stop, ahead) }
}

describe('biển số điểm giao bên đường', () => {
  test('xe đứng ở điểm nào thì biển của điểm đó nằm đúng sau cửa xe', () => {
    for (const [index, open] of spans('open').entries()) {
      const { ahead, opacity } = at((open.from + open.to) / 2, index)
      expect(PIVOT_X - ahead).toBeCloseTo(LENGTH + MARK.behindDoor, 6)
      expect(opacity).toBe(1)
    }
  })

  test('biển hiện dần lúc cửa khép ở chỗ trước đó, không bật lên giữa đường', () => {
    const shut = spans('shut')[1]!
    expect(at(shut.from, 1).opacity).toBe(0)
    let last = 0
    for (let ms = shut.from; ms <= spans('brake')[1]!.to; ms += 50) {
      const { opacity } = at(ms, 1)
      expect(opacity - last).toBeGreaterThanOrEqual(-1e-9)
      expect(opacity - last).toBeLessThan(0.2)
      last = opacity
    }
    expect(last).toBeCloseTo(1, 6)
  })

  test('rời điểm thì biển của nó ở lại phía sau rồi mờ hẳn trước khúc cua kế', () => {
    const depart = spans('depart')[1]!
    expect(at(depart.from, 0).opacity).toBe(1)
    expect(at(depart.to, 0).ahead).toBeLessThan(at(depart.from, 0).ahead)
    expect(at(spans('corner')[1]!.to, 0).opacity).toBe(0)
  })

  test('chỉ có biển của điểm đang tới và điểm vừa rời', () => {
    const cruise = spans('cruise')[2]!
    expect(at(cruise.from, 0).opacity).toBe(0)
    expect(at(spans('cruise')[0]!.from, 2).opacity).toBe(0)
  })
})
