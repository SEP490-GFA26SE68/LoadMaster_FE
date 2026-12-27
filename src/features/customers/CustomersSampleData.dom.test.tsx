import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CustomersPage } from './CustomersPage'

test('kho mẫu không có danh bạ khách: mở thẳng đường dẫn thì về màn chính của quản lý công ty', async () => {
  signedInAs('companyManager')
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/khach-hang']}>
            <Routes>
              <Route path="/khach-hang" element={<CustomersPage />} />
              <Route path="/tong-quan" element={<p>Bảng điều khiển</p>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  expect(await screen.findByText('Bảng điều khiển')).toBeInTheDocument()
})
