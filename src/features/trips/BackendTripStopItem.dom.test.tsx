import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { BackendTripStopItem } from './BackendTripStopItem'
import type { TripStopApiResponse } from './trips-backend-api'

const STOP = {
  id: 1, stopSequence: 1, stopName: 'Kho Biên Hoà', address: '1 Quốc lộ 1A', status: 'PENDING', deliveryRequirementId: 9,
  plannedArrival: '2026-12-27T09:00:00', actualArrival: null, deadline: '2026-12-27T10:00:00',
} as TripStopApiResponse

function show(stop: TripStopApiResponse) {
  render(<I18nProvider><ol><BackendTripStopItem stop={stop} /></ol></I18nProvider>)
}

test('điểm kịp hạn, chờ giao là chữ thường: không chip màu nào', () => {
  show(STOP)
  expect(screen.getByText('Dự kiến đúng hạn').className).not.toMatch(/bg-/)
  expect(screen.getByText('Chờ giao').className).not.toMatch(/bg-|border/)
})

test('chỉ điểm trễ hạn mang chip đỏ', () => {
  show({ ...STOP, plannedArrival: '2026-12-27T11:00:00' })
  expect(screen.getByText('Có nguy cơ trễ hạn').className).toMatch(/bg-badge-danger-bg/)
})
