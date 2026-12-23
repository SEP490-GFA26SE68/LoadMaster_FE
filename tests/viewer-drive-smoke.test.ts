import { describe, expect, it } from 'vitest'
import { createDriveSmoke, DRIVE_SMOKE_COUNT } from '@/features/viewer3d/drive/drive-smoke'
import { driveMotion, driveStills, driveTimeline } from '@/features/viewer3d/drive/drive-timeline'
import type { SmokeFrame } from '@/features/viewer3d/scene/smoke'

const EXHAUST = [1.2, -0.6, 2.3] as const
const timeline = driveTimeline([{ packages: 40, moved: 0 }, { packages: 30, moved: 2 }, { packages: 30, moved: 0 }, { packages: 32, moved: 0 }])
const smoke = createDriveSmoke(timeline, EXHAUST, 1)
const departs = timeline.spans.filter((span) => span.phase === 'depart')
const travel = (ms: number) => driveMotion(timeline, ms).travelM

function puffsAt(ms: number, source = smoke) {
  return Array.from({ length: DRIVE_SMOKE_COUNT }, (_, index) => {
    const out: SmokeFrame = { x: 0, y: 0, z: 0, size: 0, alpha: 0 }
    return source.write(out, index, ms, travel(ms)) ? out : null
  })
}
const alive = (ms: number, source = smoke) => puffsAt(ms, source).filter((puff) => puff !== null)

describe('khói ống xả của Chạy giả định', () => {
  it('chỉ có quanh lúc xe lăn bánh: xe đứng ở điểm giao và các cảnh tĩnh của người giảm chuyển động không có khói', () => {
    expect(departs).toHaveLength(4)
    for (const { from } of departs) expect(alive(from + 400).length).toBeGreaterThanOrEqual(3)
    const standing = timeline.spans.filter(({ phase }) => ['open', 'clear', 'unload', 'restore', 'settle', 'finish'].includes(phase))
    for (const ms of [0, ...standing.map(({ from, to }) => (from + to) / 2), ...driveStills(timeline)]) {
      expect(smoke.active(ms)).toBe(false)
      expect(alive(ms)).toHaveLength(0)
    }
  })

  it('tan hết trước khi xe vào cua', () => {
    for (const { from } of timeline.spans.filter((span) => span.phase === 'corner')) {
      expect(smoke.active(from)).toBe(false)
      expect(alive(from)).toHaveLength(0)
    }
  })

  it('`active` đúng khi và chỉ khi còn bụm khói đang bay', () => {
    for (let ms = 0; ms < timeline.durationMs; ms += 37) expect(smoke.active(ms)).toBe(alive(ms).length > 0)
  })

  it('khói ở lại trên đường: mỗi bụm lùi về đuôi xe ít nhất bằng quãng xe vừa đi', () => {
    const { from } = departs[0]!
    let compared = 0
    for (let ms = from; ms < from + 2200; ms += 50) {
      const now = puffsAt(ms), next = puffsAt(ms + 50)
      now.forEach((puff, index) => {
        const later = next[index]
        if (!puff || !later) return
        compared += 1
        expect(puff.x).toBeGreaterThanOrEqual(EXHAUST[0] - 0.1)
        expect(later.x - puff.x).toBeGreaterThanOrEqual(travel(ms + 50) - travel(ms) - 1e-9)
      })
    }
    expect(compared).toBeGreaterThan(100)
  })

  it('bụm khói nở ra, bay lên, toả về phía ống xả và nhạt dần, không bao giờ đặc quá nửa', () => {
    const { from } = departs[0]!
    const born = alive(from + 20)[0]!, grown = alive(from + 900)[0]!
    expect(grown.size).toBeGreaterThan(born.size)
    expect(grown.y).toBeGreaterThan(born.y)
    expect(grown.z).toBeGreaterThan(born.z)
    for (let ms = from; ms < from + 2600; ms += 20) for (const { alpha, size } of alive(ms)) {
      expect(alpha).toBeGreaterThan(0)
      expect(alpha).toBeLessThanOrEqual(0.5)
      expect(size).toBeLessThanOrEqual(1.3)
    }
  })

  it('ống xả bên phải xe thì khói toả sang phải', () => {
    const right = createDriveSmoke(timeline, [1.2, -0.6, -0.1], -1)
    const at = departs[0]!.from
    expect(alive(at + 900, right)[0]!.z).toBeLessThan(alive(at + 20, right)[0]!.z)
  })
})
