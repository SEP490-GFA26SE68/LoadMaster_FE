import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { DataTable } from '@/components/DataTable'
import { I18nProvider, useFormat, useT } from '@/lib/i18n'
import type { TripRow } from './trip-list'
import { createTripColumns } from './trip-list-columns'

const ROW: TripRow = {
  id: '42', name: 'Thủ Đức – Dĩ An', scheduledDate: '2026-12-27', vehicleId: '1', vehicleName: 'Hino XZU720 · 51C-123.45', driverId: null,
  driverName: null, route: '', packageCount: 12, stopCount: 3, volumePercent: null, hasActiveRoutePlan: true, status: 'PLANNED',
  sub: null, extraSub: null, phase: 'planning',
}

function Table({ rows }: { rows: TripRow[] }) {
  const columns = createTripColumns(useT(), useFormat(), { routeNames: false, plans: false, routePlan: true })
  return <DataTable data={rows} columns={columns} />
}

test('cột tuyến đường là chữ thường, chỉ trạng thái chuyến mang chip', () => {
  render(
    <I18nProvider>
      <MemoryRouter><Table rows={[ROW, { ...ROW, id: '43', hasActiveRoutePlan: false }]} /></MemoryRouter>
    </I18nProvider>,
  )

  for (const label of ['Đã có tuyến', 'Chưa có tuyến']) {
    const cell = screen.getByText(label)
    expect(cell.className).not.toMatch(/rounded-full|bg-/)
    expect(cell).toHaveClass('text-body')
  }
})
