import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import type { CargoPackage } from '@/domain/models'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { OptimizationSetupPage } from './OptimizationSetupPage'

const TRIP_ID = 'TRIP-2026-0914'

/**
 * Bố cục của Thiết lập tối ưu bản kho mẫu, cùng khung với bản máy chủ: việc cần làm ở cột phải (sức chở → credit và nút chạy → điều gì đang
 * chặn), điều đã đạt và từ vựng thuật toán nằm trong phần gập.
 */
function renderSetup(tripId = TRIP_ID) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={[`/chuyen/${tripId}/toi-uu`]}>
          <Routes><Route path="/chuyen/:tripId/toi-uu" element={<OptimizationSetupPage />} /></Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('the run button stands with the credit it costs in the summary card, not in the sky header', async () => {
  renderSetup()
  const credit = await screen.findByRole('region', { name: 'Credit' })
  expect(within(credit).getByRole('button', { name: 'Tối ưu' })).toBeEnabled()
  const header = screen.getByRole('heading', { name: 'Thiết lập tối ưu' }).closest('header') as HTMLElement
  expect(within(header).queryByRole('button', { name: 'Tối ưu' })).toBeNull()
})

test('capacity is two gauges, and the weight of the cargo is said once', async () => {
  renderSetup()
  const capacity = await screen.findByRole('region', { name: 'Sức chở' })
  expect(within(capacity).getByRole('progressbar', { name: 'Thể tích' })).toBeInTheDocument()
  expect(within(capacity).getByRole('progressbar', { name: 'Khối lượng' })).toBeInTheDocument()
  const weight = /([\d.,]+) kg \//.exec(capacity.textContent ?? '')?.[1] ?? 'không có'
  expect(document.body.textContent?.split(weight)).toHaveLength(2)
})

test('a clean check list is one line; what passed is folded away', async () => {
  renderSetup()
  const checks = await screen.findByRole('region', { name: 'Kiểm tra trước khi tối ưu' })
  expect(within(checks).getByText('Không có lỗi — có thể tối ưu.')).toBeInTheDocument()
  const passed = within(checks).getByText('5 mục đã đạt').closest('details') as HTMLElement
  expect(passed).not.toHaveAttribute('open')
  expect(within(passed).getAllByRole('listitem', { hidden: true })).toHaveLength(5)
})

test('an available vehicle needs no chip: only an unusual state is worth one', async () => {
  renderSetup()
  await screen.findByRole('combobox', { name: 'Xe chở chuyến này' })
  expect(screen.queryByText('Sẵn sàng')).toBeNull()
})

test('cargo heavier than the payload warns on the gauge and stays out of the fold; the run stays allowed', async () => {
  const db = getMockDb()
  const trip = await db.getTrip(TRIP_ID)
  const heavy = trip.packages.map((pkg): CargoPackage => ({ ...pkg, weightKg: 900, mustLoad: true }))
  await db.updateTrip(TRIP_ID, { packages: heavy })
  renderSetup()
  const capacity = await screen.findByRole('region', { name: 'Sức chở' })
  expect(within(capacity).getByText('Vượt')).toHaveClass('text-warning')
  const checks = screen.getByRole('region', { name: 'Kiểm tra trước khi tối ưu' })
  expect(within(checks).getByText('Tải trọng').closest('details')).toBeNull()
  expect(within(checks).getByRole('button', { name: 'Đổi xe' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tối ưu' })).toBeEnabled()
  await db.updateTrip(TRIP_ID, { packages: trip.packages })
})
