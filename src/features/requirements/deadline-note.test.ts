import { expect, test } from 'vitest'
import { deadlineNote } from './deadline-note'

/** Dòng phụ dưới hạn giao: chỉ khi yêu cầu chưa giao xong và hạn còn dưới 24 giờ hoặc đã qua. */
const NOW = Date.parse('2026-12-28T08:00:00+07:00')

test.each([
  // Còn từ 24 giờ trở lên: không có dòng nào
  ['2026-12-29T08:00:00+07:00', null],
  ['2027-01-02T17:00:00+07:00', null],
  // Dưới 24 giờ: số giờ làm tròn xuống, không hứa nhiều hơn thật
  ['2026-12-29T07:59:00+07:00', { tone: 'soon', unit: 'hours', count: 23 }],
  ['2026-12-28T13:30:00+07:00', { tone: 'soon', unit: 'hours', count: 5 }],
  ['2026-12-28T09:00:00+07:00', { tone: 'soon', unit: 'hours', count: 1 }],
  // Dưới một giờ thì nói bằng phút, ít nhất 1 phút
  ['2026-12-28T08:40:00+07:00', { tone: 'soon', unit: 'minutes', count: 40 }],
  ['2026-12-28T08:00:20+07:00', { tone: 'soon', unit: 'minutes', count: 1 }],
  // Đúng giờ hẹn trở đi là quá hạn; từ hai ngày thì nói bằng ngày
  ['2026-12-28T08:00:00+07:00', { tone: 'late', unit: 'minutes', count: 1 }],
  ['2026-12-28T06:00:00+07:00', { tone: 'late', unit: 'hours', count: 2 }],
  ['2026-12-26T09:00:00+07:00', { tone: 'late', unit: 'hours', count: 47 }],
  ['2026-12-25T08:00:00+07:00', { tone: 'late', unit: 'days', count: 3 }],
])('deadline %s reads %o', (deadline, note) => {
  expect(deadlineNote(deadline, { delivered: false, nowMs: NOW })).toStrictEqual(note)
})

test('a delivered requirement or an unreadable deadline has no note', () => {
  expect(deadlineNote('2026-12-28T06:00:00+07:00', { delivered: true, nowMs: NOW })).toBeNull()
  expect(deadlineNote('không rõ', { delivered: false, nowMs: NOW })).toBeNull()
})
