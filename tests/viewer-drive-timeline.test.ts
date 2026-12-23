import { describe, expect, it } from 'vitest'
import type { DrivePhase } from '../src/features/viewer3d/drive/drive-types'
import { driveMotion, driveStills, driveTimeline, MAX_UNLOAD_BEATS, spanAt, unloadedBeats } from '../src/features/viewer3d/drive/drive-timeline'

const stops = (count: number, packages = 60, moved = 0) => Array.from({ length: count }, () => ({ packages, moved }))
/** Xe đang lăn bánh: cửa phải đóng. */
const ROLLING: readonly DrivePhase[] = ['depart', 'cruise', 'corner', 'straight', 'brake']
const samples = (durationMs: number, stepMs = 50) => Array.from({ length: Math.ceil(durationMs / stepMs) + 1 }, (_, index) => Math.min(durationMs, index * stepMs))

describe('kịch bản chạy giả định', () => {
  it('các đoạn nối liền nhau, từ 0 tới hết', () => {
    const { spans, durationMs } = driveTimeline(stops(4))
    expect(spans[0]).toEqual({ phase: 'shut', stopIndex: 0, from: 0, to: 900 })
    spans.slice(1).forEach((span, index) => expect(span.from).toBe(spans[index]!.to))
    expect(spans.at(-1)).toEqual({ phase: 'finish', stopIndex: 3, from: durationMs, to: durationMs })
  })

  it('bốn điểm: 37,2 giây cộng phần dỡ, dưới 52 giây kể cả khi điểm nào cũng dỡ lâu nhất', () => {
    // Một kiện mỗi điểm: dỡ 600 + 130 ms
    expect(driveTimeline(stops(4, 1)).durationMs).toBe(37_200 + 4 * 730)
    expect(driveTimeline(stops(4, 250, 3)).durationMs).toBe(37_200 + 4 * 3_600)
    expect(driveTimeline(stops(4, 250, 3)).durationMs).toBeLessThan(52_000)
  })

  it('tám điểm: các đoạn đường rút còn 0,6 lần, dưới 85 giây', () => {
    const { spans, durationMs } = driveTimeline(stops(8, 125, 2))
    const cruise = spans.find((span) => span.phase === 'cruise')!
    expect(cruise.to - cruise.from).toBeCloseTo(1_080, 6)
    expect(durationMs).toBeCloseTo(54_640 + 8 * 3_600, 6)
    expect(durationMs).toBeLessThan(85_000)
  })

  it('đóng cửa và rời chỗ thuộc về điểm kế tiếp, điểm cuối không có hai đoạn đó', () => {
    const { spans } = driveTimeline(stops(2, 10))
    expect(spans.map((span) => `${span.phase}${span.stopIndex}`)).toEqual([
      'shut0', 'depart0', 'cruise0', 'corner0', 'straight0', 'brake0', 'open0', 'unload0', 'settle0',
      'shut1', 'depart1', 'cruise1', 'corner1', 'straight1', 'brake1', 'open1', 'unload1', 'settle1', 'finish1',
    ])
  })

  it('điểm có kiện chắn: dời ra 450 ms trước khi dỡ, đặt lại 450 ms sau khi dỡ', () => {
    const { spans } = driveTimeline([{ packages: 5, moved: 2 }])
    const lengths = Object.fromEntries(spans.map((span) => [span.phase, span.to - span.from]))
    expect(lengths).toMatchObject({ clear: 450, unload: 600 + 130 * 5, restore: 450 })
  })

  it('không có điểm nào thì không có gì để chạy', () => {
    expect(driveTimeline([])).toEqual({ spans: [{ phase: 'finish', stopIndex: 0, from: 0, to: 0 }], durationMs: 0 })
  })

  it('tìm đoạn: mốc nối thuộc đoạn sau, quá hai đầu thì kẹp lại', () => {
    const timeline = driveTimeline(stops(1, 1))
    expect(spanAt(timeline, -5).phase).toBe('shut')
    expect(spanAt(timeline, 899.9).phase).toBe('shut')
    expect(spanAt(timeline, 900).phase).toBe('depart')
    expect(spanAt(timeline, timeline.durationMs).phase).toBe('finish')
    expect(spanAt(timeline, timeline.durationMs + 1_000).phase).toBe('finish')
  })
})

describe('kiện ra khỏi xe theo nhịp', () => {
  const timeline = driveTimeline([{ packages: 250, moved: 0 }])
  const unload = timeline.spans.find((span) => span.phase === 'unload')!
  const at = (ms: number) => unloadedBeats(spanAt(timeline, ms), ms, 250)

  it('chưa dỡ là 0, dỡ xong là đủ', () => {
    expect(at(unload.from - 1)).toBe(0)
    expect(at(unload.to)).toBe(250)
    expect(at(timeline.durationMs)).toBe(250)
  })

  it('không bao giờ giảm, và đổi nhiều nhất 24 lần dù điểm có 250 kiện', () => {
    const counts = samples(timeline.durationMs, 5).map(at)
    counts.slice(1).forEach((count, index) => expect(count).toBeGreaterThanOrEqual(counts[index]!))
    expect(new Set(counts.filter((count) => count > 0)).size).toBe(MAX_UNLOAD_BEATS)
  })

  it('kiện cuối ra sớm hơn cuối đoạn để còn kịp bay ra', () => {
    expect(at(unload.to - 300)).toBe(250)
  })

  it('ít kiện thì mỗi nhịp một kiện', () => {
    const few = driveTimeline([{ packages: 3, moved: 0 }])
    const counts = samples(few.durationMs, 5).map((ms) => unloadedBeats(spanAt(few, ms), ms, 3))
    expect([...new Set(counts)]).toEqual([0, 1, 2, 3])
  })
})

describe('chuyển động theo mốc giờ', () => {
  const timeline = driveTimeline(stops(4, 80, 1))
  const all = samples(timeline.durationMs).map((ms) => ({ ms, span: spanAt(timeline, ms), motion: driveMotion(timeline, ms) }))

  it('xe không bao giờ lùi và chỉ tiến ở các đoạn lăn bánh', () => {
    all.slice(1).forEach(({ motion, span }, index) => {
      const before = all[index]!
      expect(motion.travelM).toBeGreaterThanOrEqual(before.motion.travelM - 1e-9)
      if (!ROLLING.includes(span.phase) && span === before.span) expect(motion.travelM).toBe(before.motion.travelM)
    })
    expect(all.at(-1)!.motion.travelM).toBeGreaterThan(60)
  })

  it('tua tới một mốc cho đúng tư thế của phát tới mốc đó', () => {
    // Phát: hỏi lần lượt; tua: lịch mới, hỏi thẳng mốc cần
    for (const { ms, motion } of all.filter((_, index) => index % 37 === 0)) expect(driveMotion(driveTimeline(stops(4, 80, 1)), ms)).toEqual(motion)
  })

  it('cửa đóng hẳn suốt lúc lăn bánh, mở hẳn lúc dỡ', () => {
    for (const { span, motion } of all) {
      if (ROLLING.includes(span.phase)) expect(motion.doorOpen).toBe(0)
      if (['clear', 'unload', 'restore', 'settle', 'finish'].includes(span.phase)) expect(motion.doorOpen).toBe(1)
    }
    expect(driveMotion(timeline, 0).doorOpen).toBe(1)
  })

  it('không đoạn nào giật: tư thế và quãng đường liền nhau qua mốc nối', () => {
    for (const { from } of timeline.spans.slice(1)) {
      const before = driveMotion(timeline, from - 0.01)
      const after = driveMotion(timeline, from)
      for (const key of ['travelM', 'bend', 'pitch', 'roll', 'bounce', 'doorOpen'] as const) expect(after[key], `${key} ở ${from}`).toBeCloseTo(before[key], 2)
    }
  })

  it('chỉ cong đường và nghiêng thân khi vào cua, hai điểm liền nhau rẽ hai phía; thân ngả ra ngoài cua', () => {
    const middle = (stopIndex: number) => {
      const span = timeline.spans.find((entry) => entry.phase === 'corner' && entry.stopIndex === stopIndex)!
      return driveMotion(timeline, (span.from + span.to) / 2)
    }
    expect(Math.sign(middle(0).bend)).toBe(-Math.sign(middle(1).bend))
    expect(Math.abs(middle(0).roll)).toBeGreaterThan(0.01)
    // Đường rẽ sang phía z dương thì nóc ngả về phía z âm
    expect(Math.sign(middle(0).roll)).toBe(-Math.sign(middle(0).bend))
    expect(Math.sign(middle(0).roll)).toBe(-Math.sign(middle(1).roll))
    for (const { span, motion } of all) if (span.phase !== 'corner') expect([Math.abs(motion.bend), Math.abs(motion.roll)]).toEqual([0, 0])
  })

  it('phanh: chúi đầu, đèn phanh sáng; hàng xét theo đúng tình huống', () => {
    const brake = timeline.spans.find((span) => span.phase === 'brake')!
    const motion = driveMotion(timeline, brake.from + 500)
    // Đầu xe ở phía x âm: chúi đầu là mũi thấp xuống, tức quay dương quanh trục z
    expect(motion.pitch).toBeGreaterThan(0.005)
    expect(motion.brakeLight).toBe(true)
    for (const { span, motion: each } of all) {
      expect(each.cargoSituation).toBe(span.phase === 'brake' ? 'BRAKING' : span.phase === 'corner' ? 'CORNERING' : null)
      if (['depart', 'cruise', 'corner', 'straight'].includes(span.phase)) expect(each.brakeLight).toBe(false)
    }
  })
})

describe('cảnh đứng yên khi giảm chuyển động', () => {
  it('mỗi điểm hai cảnh: đang tới (xe còn đóng cửa) và đã dỡ', () => {
    const timeline = driveTimeline(stops(3, 20, 1))
    const stills = driveStills(timeline)
    expect(stills.map((ms) => { const span = spanAt(timeline, ms); return `${span.phase}${span.stopIndex}` }))
      .toEqual(['straight0', 'settle0', 'straight1', 'settle1', 'straight2', 'settle2', 'finish2'])
    for (const ms of stills) expect(driveMotion(timeline, ms).roll).toBeCloseTo(0, 9)
  })
})
