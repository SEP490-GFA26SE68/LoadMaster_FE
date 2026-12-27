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

function Table({ rows, routeNames = false }: { rows: TripRow[]; routeNames?: boolean }) {
  const columns = createTripColumns(useT(), useFormat(), { routeNames, plans: false })
  return <DataTable data={rows} columns={columns} />
}

test('danh sách chỉ nói tới tuyến khi chuyến đã chốt thứ tự mà chưa có tuyến', () => {
  render(
    <I18nProvider>
      <MemoryRouter>
        <Table rows={[ROW, { ...ROW, id: '43', hasActiveRoutePlan: false }, { ...ROW, id: '44', status: 'DRAFT', hasActiveRoutePlan: false }]} />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(screen.queryByText('Đã có tuyến')).toBeNull()
  expect(screen.queryByRole('columnheader', { name: 'Tuyến đường' })).toBeNull()
  expect(screen.getAllByText('3 điểm')).toHaveLength(2)
  expect(screen.getAllByText('3 điểm · Chưa có tuyến')).toHaveLength(1)
})

test('kho mẫu: dòng dưới tên chuyến chỉ có số điểm, tên các điểm nằm ở tooltip — không in chuỗi bị cắt', () => {
  const route = 'Công ty TNHH Thực phẩm Sài Gòn → Siêu thị Co.opmart Bình Dương → Kho Bách Hoá Xanh Dĩ An'
  render(
    <I18nProvider>
      <MemoryRouter>
        <Table routeNames rows={[{ ...ROW, route }]} />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(screen.getByText('3 điểm')).toHaveAttribute('title', route)
  expect(screen.queryByText(/→/)).toBeNull()
})
