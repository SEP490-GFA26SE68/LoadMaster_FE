import { describe, expect, it } from 'vitest'
import { BLINK_SECONDS, LAMP, writeLampPowers } from '@/features/viewer3d/drive/drive-lamps'
import { driveMotion, driveTimeline } from '@/features/viewer3d/drive/drive-timeline'
import type { DrivePhase } from '@/features/viewer3d/drive/drive-types'

const timeline = driveTimeline([{ packages: 4, moved: 1 }, { packages: 4, moved: 0 }])

/** Đèn ở giữa (hay ở phần `share`) của một đoạn, tại `seconds` giây thật. */
function lamps(phase: DrivePhase, stopIndex: number, { share = 0.5, seconds = 0, still = false } = {}) {
  const span = timeline.spans.find((item) => item.phase === phase && item.stopIndex === stopIndex)!
  const ms = span.from + (span.to - span.from) * share
  const out = [9, 9, 9, 9, 9]
  writeLampPowers(out, { span, ms, brakeLight: driveMotion(timeline, ms).brakeLight, seconds, still })
  return { head: out[LAMP.head]!, tail: out[LAMP.tail]!, brake: out[LAMP.brake]!, left: out[LAMP.left]!, right: out[LAMP.right]! }
}

describe('đèn của xe lúc chạy giả định', () => {
  it('đèn pha và đèn hậu lên dần lúc đóng cửa ở kho, rồi sáng suốt chuyến', () => {
    expect(lamps('shut', 0, { share: 0 })).toMatchObject({ head: 0, tail: 0 })
    expect(lamps('shut', 0, { share: 1 })).toMatchObject({ head: 1, tail: 0.35 })
    expect(lamps('shut', 1, { share: 0 })).toMatchObject({ head: 1, tail: 0.35 })
    expect(lamps('cruise', 0)).toMatchObject({ head: 1, tail: 0.35 })
  })

  it('đèn phanh sáng khi phanh và khi đứng, tắt khi chạy', () => {
    expect(lamps('brake', 0).brake).toBe(1)
    expect(lamps('unload', 0).brake).toBe(1)
    expect(lamps('cruise', 0).brake).toBe(0)
  })

  it('xi-nhan đúng phía vào cua: điểm chẵn rẽ trái, điểm lẻ rẽ phải; phía kia không sáng', () => {
    expect(lamps('corner', 0)).toMatchObject({ left: 1, right: 0 })
    expect(lamps('corner', 1)).toMatchObject({ left: 0, right: 1 })
    // Bật từ cuối đoạn đường thẳng, không bật ngay từ đầu
    expect(lamps('cruise', 0, { share: 0.95 })).toMatchObject({ left: 1, right: 0 })
    expect(lamps('cruise', 0, { share: 0.2 })).toMatchObject({ left: 0, right: 0 })
  })

  it('đứng ở điểm giao thì cả hai xi-nhan cùng nháy; hết chuyến thì tắt', () => {
    expect(lamps('unload', 1)).toMatchObject({ left: 1, right: 1 })
    expect(lamps('settle', 0)).toMatchObject({ left: 1, right: 1 })
    expect(lamps('finish', 1)).toMatchObject({ left: 0, right: 0 })
  })

  it('nháy theo giờ thật, dưới ba lần mỗi giây; cảnh đứng yên thì sáng đều', () => {
    expect(1 / BLINK_SECONDS).toBeLessThan(3)
    expect(lamps('corner', 0, { seconds: BLINK_SECONDS * 0.9 }).left).toBe(0)
    expect(lamps('corner', 0, { seconds: BLINK_SECONDS * 1.1 }).left).toBe(1)
    expect(lamps('corner', 0, { seconds: BLINK_SECONDS * 0.9, still: true }).left).toBeCloseTo(0.8, 6)
  })
})
