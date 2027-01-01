import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import { VehicleTypesPage } from './VehicleTypesPage'

test('bảng loại xe: xe đang dùng là chữ, không chip; bỏ mã nội bộ; độ lệch trọng tâm mặc định không nhắc lại từng dòng', async () => {
  signedInAs('dispatcher')
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter><VehicleTypesPage /></MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  // Trang chỉ còn một bảng: gắn loại cho xe nằm ở ô "Loại xe" của form xe
  const table = await screen.findByRole('table', {}, { timeout: 5000 })
  const inTable = within(table)
  expect(inTable.queryByText(/^VT-/)).not.toBeInTheDocument()
  expect(inTable.queryByText(/Trọng tâm lệch tối đa 15%/)).not.toBeInTheDocument()
  // Seed gắn "Truck 6m" cho một loại: tên xe là chữ thường
  const vehicles = inTable.getAllByRole('row').slice(1).map((row) => row.querySelectorAll('td')[4]!)
  expect(vehicles.some((cell) => cell.textContent !== '' && cell.textContent !== 'Chưa có xe nào')).toBe(true)
  for (const cell of vehicles) expect(cell.innerHTML).not.toMatch(/\bbg-/)
})
