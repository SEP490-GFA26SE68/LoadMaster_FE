import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, test, vi } from 'vitest'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { ForbiddenPage } from './ForbiddenPage'
import { NotFoundPage } from './NotFoundPage'
import { Providers } from './providers'

/** Dựng một phần tử ở `/` với màn lỗi chung làm `errorElement`; đường dẫn khác `/` là 404. */
function open(path: string, element: ReactNode = null) {
  const router = createMemoryRouter([{ path: '/', element, errorElement: <NotFoundPage /> }], { initialEntries: [path] })
  render(<Providers><RouterProvider router={router} /></Providers>)
}

test('404 offers only the way home: reloading a page that does not exist changes nothing', async () => {
  open('/khong-co')
  expect(await screen.findByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Về màn chính' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Tải lại trang' })).not.toBeInTheDocument()
})

test('a render error can be reloaded and points to the LoadMaster team', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  function Broken(): never {
    throw new Error('hỏng khi vẽ')
  }
  open('/', <Broken />)
  expect(await screen.findByRole('button', { name: 'Tải lại trang' })).toBeInTheDocument()
  expect(screen.getByText('Màn hình gặp sự cố khi tải. Thử tải lại trang; nếu vẫn lỗi, báo cho đội LoadMaster.')).toBeInTheDocument()
})

test.each<[Role, string]>([
  ['dispatcher', 'Tài khoản Điều phối viên không mở được màn này. Cần dùng màn này thì liên hệ quản trị công ty của bạn.'],
  ['companyAdmin', 'Tài khoản Quản trị công ty không mở được màn này. Cần dùng màn này thì gửi yêu cầu hỗ trợ cho đội LoadMaster.'],
  ['systemSupporter', 'Tài khoản Hỗ trợ khách hàng không mở được màn này. Cần dùng màn này thì liên hệ quản trị hệ thống.'],
  ['systemAdmin', 'Tài khoản Quản trị hệ thống không mở được màn này.'],
])('403 tells %s who can help', async (role, text) => {
  signedInAs(role)
  open('/', <ForbiddenPage />)
  expect(await screen.findByText(text)).toBeInTheDocument()
})
