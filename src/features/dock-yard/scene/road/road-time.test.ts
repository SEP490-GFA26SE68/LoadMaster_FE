import { describe, expect, it } from 'vitest'
import type { BayRoad, RoadStop } from '../../dock-types'
import { LEG_M, liveMoment, roadDay, momentAt, metresAt, needleShift, railEnds, tickLabels, vehicleAt } from './road-time'

const at = (time: string) => `2026-09-14T${time}:00+07:00`
const ms = (time: string) => Date.parse(at(time))

const stop = (number: number, patch: Partial<RoadStop> = {}): RoadStop => ({
  number,
  name: `Khách ${number}`,
  done: false,
  arrived: false,
  arrivedAt: null,
  point: null,
  eta: null,
  level: null,
  ...patch,
})
const passed = (number: number, time: string) => stop(number, { done: true, arrived: true, arrivedAt: at(time) })

const road = (stops: RoadStop[], patch: Partial<BayRoad> = {}): BayRoad => ({
  done: stops.filter(({ done }) => done).length,
  total: stops.length,
  next: stops.find(({ done }) => !done) ?? null,
  stops,
  position: { progress: 0.5, located: true },
  incidents: 0,
  isMockResult: true,
  ...patch,
})

const STOPS = [passed(1, '09:40'), stop(2, { eta: at('11:00') }), stop(3, { eta: at('13:30') })]
const day = (departure: string | null, stops: RoadStop[], now: string) => roadDay(departure === null ? null : at(departure), road(stops), ms(now))

describe('roadDay', () => {
  it('xếp giờ xuất phát, giờ tới thật rồi giờ dự kiến thành các mốc', () => {
    const found = day('08:00', STOPS, '10:12')
    expect(found?.marks.map(({ stop: of, time, isReal }) => [of?.number ?? 0, time, isReal])).toEqual([
      [0, ms('08:00'), false],
      [1, ms('09:40'), true],
      [2, ms('11:00'), false],
      [3, ms('13:30'), false],
    ])
    expect([found?.from, found?.to]).toEqual([ms('08:00'), ms('13:30')])
  })

  it('bỏ giờ xuất phát theo lịch khi xe đã tới điểm đầu sớm hơn giờ đó', () => {
    expect(day('10:00', STOPS, '10:12')?.marks.map((mark) => mark.stop?.number)).toEqual([1, 2, 3])
  })

  it('bỏ điểm không có giờ nào, kéo thước tới bây giờ khi mọi mốc đã qua', () => {
    const late = day('08:00', [passed(1, '09:40'), stop(2)], '12:03')
    expect(late?.marks).toHaveLength(2)
    expect(late?.to).toBe(ms('12:05'))
  })

  it('giờ không theo thứ tự đi thì mốc sau không đứng trước mốc trước, chữ vẫn giữ giờ gốc', () => {
    const found = day(null, [passed(1, '09:40'), stop(2, { eta: at('09:30') })], '09:45')
    expect(found?.marks[1]).toMatchObject({ at: ms('09:40'), time: ms('09:30') })
  })

  it('không có mốc nào thì không có thước', () => {
    expect(day(null, [stop(1), stop(2)], '10:00')).toBeNull()
  })

  it('chưa tới giờ xuất phát theo lịch mà xe đã chạy thì thước bắt đầu từ bây giờ', () => {
    expect(day('08:00', [stop(1, { eta: at('09:00') })], '07:50')?.from).toBe(ms('07:50'))
  })
})

describe('momentAt', () => {
  const found = day('08:00', STOPS, '10:12')
  const say = (time: string) => {
    const moment = found && momentAt(found, ms(time))
    return moment && [moment.kind, 'stop' in moment ? moment.stop.number : 0]
  }

  it('quá khứ đọc mốc vừa qua: giờ xuất phát, rồi giờ tới thật', () => {
    expect(say('08:30')).toEqual(['departure', 0])
    expect(say('09:40')).toEqual(['arrived', 1])
    expect(say('10:00')).toEqual(['arrived', 1])
  })

  it('tương lai đọc mốc sắp tới và luôn nói là dự kiến', () => {
    expect(say('10:30')).toEqual(['expected', 2])
    expect(say('11:01')).toEqual(['expected', 3])
    expect(say('13:30')).toEqual(['expected', 3])
  })
})

describe('liveMoment', () => {
  it('đang chạy thì nói điểm đang tới, đang ở điểm thì nói điểm đó', () => {
    expect(liveMoment(road(STOPS))).toMatchObject({ kind: 'heading', stop: { number: 2 }, time: ms('11:00') })
    expect(liveMoment(road([stop(1, { arrived: true, arrivedAt: at('09:40') })]))).toMatchObject({ kind: 'atStop', stop: { number: 1 }, since: ms('09:40') })
  })

  it('chưa có giờ dự kiến thì không có giờ', () => {
    expect(liveMoment(road([stop(1)]))).toMatchObject({ kind: 'heading', time: null })
  })

  it('mọi điểm đã xong mà chuyến chưa đóng', () => {
    expect(liveMoment(road([passed(1, '09:40')]))).toEqual({ kind: 'allDone' })
  })
})

describe('vehicleAt', () => {
  const place = (stops: RoadStop[], patch: Partial<BayRoad> = {}, now = '10:12') => {
    const found = day('08:00', stops, now)
    return found && vehicleAt(found, road(stops, patch))
  }

  it('xe đứng ở điểm nào thì ở đúng mốc của điểm đó, dù đã đứng bao lâu', () => {
    const stops = [passed(1, '08:40'), stop(2, { arrived: true, arrivedAt: at('09:20') }), stop(3, { eta: at('17:30') })]
    expect(place(stops, {}, '17:00')).toBe(ms('09:20'))
  })

  it('xe đang chạy thì ở giữa hai mốc theo phần chặng đã đi, không theo giờ', () => {
    // Đã giao 1 trên 3 điểm, đi được một phần tư chặng tới điểm 2 (09:40 → 11:00)
    expect(place(STOPS, { position: { progress: 1.25 / 3, located: true } })).toBeCloseTo(ms('10:00'), -2)
  })

  it('không biết vị trí xe, hay thiếu mốc ở đầu chặng, thì không đặt xe lên thước', () => {
    expect(place(STOPS, { position: { progress: 1 / 3, located: false } })).toBeNull()
    expect(place(STOPS, { position: null })).toBeNull()
    expect(place([stop(1, { done: true, arrived: true }), stop(2, { eta: at('11:00') })])).toBeNull()
  })

  it('giao hết các điểm thì xe ở mốc tới cuối cùng', () => {
    expect(place([passed(1, '08:40'), passed(2, '09:50')])).toBe(ms('09:50'))
  })
})

describe('railEnds', () => {
  const ends = (stops: RoadStop[], now: string) => {
    const found = day('08:00', stops, now)
    return found && railEnds(found)
  }

  it('đầu thước là giờ theo lịch, cuối thước là giờ dự kiến thì nói ra, đúng giờ của mốc chứ không phải nấc của thước', () => {
    const stops = [passed(1, '09:40'), stop(2, { eta: at('13:28') })]
    expect(ends(stops, '10:12')).toEqual([{ source: 'scheduled', time: ms('08:00') }, { source: 'about', time: ms('13:28') }])
  })

  it('cuối thước là giờ đã tới thật, hay thước kéo tới bây giờ, thì không gọi là dự kiến', () => {
    expect(ends([passed(1, '08:40')], '08:30')).toMatchObject([{ source: 'scheduled' }, { source: null, time: ms('08:40') }])
    expect(ends([stop(1, { eta: at('09:00') })], '10:12')).toMatchObject([{ source: 'scheduled' }, { source: null, time: ms('10:15') }])
  })
})

describe('metresAt', () => {
  const marks = day('08:00', STOPS, '10:12')?.marks ?? []

  it('mỗi mốc cách nhau một chặng, giữa hai mốc thì chia theo giờ', () => {
    expect(metresAt(marks, ms('08:00'))).toBe(0)
    expect(metresAt(marks, ms('08:50'))).toBe(LEG_M / 2)
    expect(metresAt(marks, ms('09:40'))).toBe(LEG_M)
    expect(metresAt(marks, ms('13:30'))).toBe(3 * LEG_M)
  })

  it('ngoài hai đầu thì đứng ở mốc đầu, mốc cuối', () => {
    expect(metresAt(marks, ms('07:00'))).toBe(0)
    expect(metresAt(marks, ms('15:00'))).toBe(3 * LEG_M)
  })
})

describe('tickLabels', () => {
  it('hai mốc sát nhau thì mốc sau không in số', () => {
    expect(tickLabels([0, 0.02, 0.5, 1], 300, 24)).toEqual([true, false, true, true])
  })

  it('điểm xe đang ở hay sắp tới luôn giữ số, mốc chen vào thì nhường', () => {
    expect(tickLabels([0, 0.02, 0.05, 1], 300, 24, 1)).toEqual([false, true, false, true])
  })
})

describe('needleShift', () => {
  const rail = 200

  it('xa mọi ô số thì kim đứng đúng giờ', () => {
    expect(needleShift(0.5, [0, 0.1, 1], rail, 26)).toBe(0)
  })

  it('sắp tới giờ của điểm kế tiếp: kim lùi lại để ô số còn đọc được', () => {
    expect(needleShift(0.95, [0, 0.1, 1], rail, 26)).toBeCloseTo(-16)
  })

  it('vừa qua giờ của một điểm, hay đúng lúc xe tới: kim đứng bên phải ô số', () => {
    expect(needleShift(0.15, [0.1, 1], rail, 26)).toBeCloseTo(16)
    expect(needleShift(0.1, [0.1, 1], rail, 26)).toBeCloseTo(26)
  })

  it('không đổi bên của ô số và không ra ngoài thước: hết chỗ thì đứng đúng giờ', () => {
    expect(needleShift(1, [0, 1], rail, 26)).toBe(0)
    expect(needleShift(0.02, [0.1, 0.9], rail, 26)).toBe(0)
    expect(needleShift(0.5, [0.4, 0.55, 0.65], rail, 26)).toBe(0)
  })
})
