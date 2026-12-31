import { describe, expect, test } from 'vitest'
import { hasScheduleConflict, hasScheduleNotes, NO_SCHEDULE, scheduleOf } from './vehicle-schedule'

/** Lịch của xe do máy chủ trả: trùng lịch (chuyến khác cùng ngày) và chuyến chưa rõ giờ là hai điều khác nhau. */
describe('scheduleOf', () => {
  test('reads the trip code and the Vietnam local time of each conflict', () => {
    const { conflicts, unknown } = scheduleOf({ scheduleConflicts: [{ tripCode: 'TRIP-77', departureTime: '2027-01-12T08:30:00' }], scheduleUnknown: ['TRIP-80'] })
    expect(conflicts.map((item) => item.tripCode)).toStrictEqual(['TRIP-77'])
    expect(Date.parse(conflicts[0]!.departureAt)).toBe(Date.parse('2027-01-12T01:30:00Z'))
    expect(unknown).toStrictEqual(['TRIP-80'])
  })

  test('an old server without the fields has no schedule at all', () => {
    expect(scheduleOf({})).toStrictEqual({ conflicts: [], unknown: [] })
    expect(scheduleOf({ scheduleConflicts: null, scheduleUnknown: 'TRIP-1' })).toStrictEqual({ conflicts: [], unknown: [] })
  })

  test('malformed entries are dropped, the good ones stay', () => {
    const schedule = scheduleOf({
      scheduleConflicts: [
        null, 'TRIP-1', { tripCode: 'TRIP-2' }, { tripCode: 7, departureTime: '2027-01-12T08:30:00' }, { tripCode: ' ', departureTime: '2027-01-12T08:30:00' },
        { tripCode: 'TRIP-3', departureTime: 'sáng mai' }, { tripCode: 'TRIP-4', departureTime: '2027-01-12T08:30:00' },
      ],
      scheduleUnknown: [null, 5, '', 'TRIP-9'],
    })
    expect(schedule.conflicts.map((item) => item.tripCode)).toStrictEqual(['TRIP-4'])
    expect(schedule.unknown).toStrictEqual(['TRIP-9'])
  })
})

test('a trip without a departure time is a note, never a conflict', () => {
  const unknownOnly = scheduleOf({ scheduleUnknown: ['TRIP-80'] })
  expect(hasScheduleConflict(unknownOnly)).toBe(false)
  expect(hasScheduleNotes(unknownOnly)).toBe(true)
  expect(hasScheduleNotes(NO_SCHEDULE)).toBe(false)
  expect(hasScheduleConflict(undefined)).toBe(false)
})
