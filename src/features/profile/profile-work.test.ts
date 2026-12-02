import { expect, test } from 'vitest'
import { countWhere, isOpenTicket, monthOf, previousMonth, trialStatusFor } from './profile-work'

test('the month of a day is the pay period the server reads', () => {
  expect(monthOf(new Date(2026, 11, 1))).toBe('2026-12')
  expect(monthOf(new Date(2027, 0, 31))).toBe('2027-01')
})

test('the month before January is December of the year before', () => {
  expect(previousMonth('2027-01')).toBe('2026-12')
  expect(previousMonth('2026-12')).toBe('2026-11')
})

test('a ticket is open until it is resolved or closed', () => {
  const tickets = [{ status: 'OPEN' }, { status: 'IN_PROGRESS' }, { status: 'RESOLVED' }, { status: 'CLOSED' }] as const
  expect(countWhere(tickets, isOpenTicket)).toBe(2)
})

test('a trial request waits for the platform manager first, then for the system admin', () => {
  expect(trialStatusFor('systemManager')).toBe('PENDING')
  expect(trialStatusFor('systemAdmin')).toBe('PENDING_ADMIN_CREATION')
})

test('a list still being read has no count', () => {
  expect(countWhere<{ status: string }>(undefined, () => true)).toBeUndefined()
})
