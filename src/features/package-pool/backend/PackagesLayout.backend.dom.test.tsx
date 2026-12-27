import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { warehouseListResponse, warehousePackages, warehouseTypes } from '@/test/package-list-fixture'
import { PackagesPage } from './PackagesPage'
import { PackageTypesPage } from './PackageTypesPage'

/** Bố cục bảng Kho kiện và Loại kiện của máy chủ: vừa 1.180 px, ô chọn dùng chung, chip chỉ cho điều khác thường. */
const granted = vi.hoisted(() => new Set<string>())
vi.mock('@/features/auth/useCan', () => ({ useCan: () => (permission: string) => granted.has(permission) }))
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['packages']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'packages',
}))

const rows = [
  { ...warehousePackages[0]!, id: 11, packageCode: 'PKG-011', customerPackageCode: 'PKG-011', packageTypeId: null, packageTypeName: null, packageTypeCode: null, status: 'PENDING', handlingClass: 'STANDARD' },
  { ...warehousePackages[1]!, id: 12, packageCode: 'PKG-012', customerPackageCode: 'KH-7', deliveryRequirementId: 31, customerName: 'An Phát', receivedPackageCount: 2, expectedPackageCount: 5, status: 'RETURNED', handlingClass: 'FRAGILE' },
]

beforeEach(() => {
  granted.clear()
  connectApiAuth(async () => 'fixture')
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input)
    if (url.pathname === '/api/packages') return Response.json({ success: true, data: rows, page: 0, size: 25, totalElements: 2, totalPages: 1, last: true })
    if (url.pathname === '/api/package-types') {
      return Response.json({ ...warehouseListResponse(url), data: [{ ...warehouseTypes[0]!, name: 'Thùng sữa', typeCode: 'SUA' }, { ...warehouseTypes[1]!, name: 'Thùng ly', isFragile: true }] })
    }
    return Response.json(warehouseListResponse(url))
  }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  connectApiAuth(async () => null)
})

function open(path = '/kien-hang') {
  const router = createMemoryRouter(
    [{ path: '/kien-hang', element: <PackagesPage /> }, { path: '/loai-kien', element: <PackageTypesPage /> }],
    { initialEntries: [path] },
  )
  render(
    <I18nProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nProvider>,
  )
  return userEvent.setup()
}

const headers = () => screen.getAllByRole('columnheader').map((cell) => cell.textContent)
/** Tổng bề rộng các cột khai bằng px: phần còn lại là chỗ của cột Điểm đến. */
const fixedWidth = () => screen.getAllByRole('columnheader').reduce((sum, cell) => sum + (Number.parseFloat((cell as HTMLElement).style.width) || 0), 0)

test('cột cố định của bảng kiện chừa ít nhất 160 px cho Điểm đến ở màn 1.180 px, Trạng thái đứng ngay sau mã', async () => {
  granted.add('labels.print')
  open()
  await screen.findByRole('button', { name: 'PKG-011' })
  expect(headers().slice(1)).toStrictEqual(['Mã kiện', 'Trạng thái', 'Khách hàng', 'Loại kiện · loại hàng', 'Kích thước (D × R × C)', 'Khối lượng', 'Điểm đến'])
  expect(fixedWidth()).toBeLessThanOrEqual(1132 - 160)
})

test('mã kiện của khách chỉ hiện khi khác mã kiện, không mã số trần, ô trống là gạch ngang', async () => {
  open()
  const plain = (await screen.findByRole('button', { name: 'PKG-011' })).closest('tr')!
  expect(within(plain).getAllByText('PKG-011')).toHaveLength(1)
  expect(plain).not.toHaveTextContent('Không có loại kiện')
  expect(plain).not.toHaveTextContent('Chưa có yêu cầu giao')
  const linked = screen.getByRole('button', { name: 'PKG-012' }).closest('tr')!
  expect(linked).toHaveTextContent('KH-7')
  expect(linked).toHaveTextContent('An Phát')
  expect(linked).toHaveTextContent('Đã nhận 2/5 kiện')
  expect(linked).not.toHaveTextContent('#31')
})

test('"Chờ xử lý" và "Thường" là chữ thường, trạng thái cần chú ý mới là chip', async () => {
  open()
  const plain = within((await screen.findByRole('button', { name: 'PKG-011' })).closest('tr')!)
  for (const text of ['Chờ xử lý', 'Thường']) expect(plain.getByText(text).className).not.toMatch(/\bbg-/)
  const returned = within(screen.getByRole('button', { name: 'PKG-012' }).closest('tr')!)
  expect(returned.getByText('Hoàn trả').className).toMatch(/\bbg-/)
})

test('chọn kiện bằng ô chọn chung; dải in nhãn chỉ hiện khi đã chọn', async () => {
  granted.add('labels.print')
  const user = open()
  await screen.findByRole('button', { name: 'PKG-011' })
  expect(screen.queryByText(/In nhãn/)).not.toBeInTheDocument()
  const box = screen.getByRole('checkbox', { name: 'Chọn kiện PKG-012' })
  expect(box.tagName).toBe('BUTTON')
  await user.click(box)
  const bar = within(screen.getByRole('region', { name: 'Đã chọn 1 kiện' }))
  expect(bar.getByRole('link', { name: 'In nhãn QR' })).toHaveAttribute('href', '/kien-hang/nhan?kien=12')
  expect(screen.getByRole('checkbox', { name: 'Chọn tất cả kiện trên trang' })).toHaveAttribute('aria-checked', 'mixed')
  await user.click(bar.getByRole('button', { name: 'Bỏ chọn' }))
  expect(screen.queryByRole('link', { name: 'In nhãn QR' })).not.toBeInTheDocument()
})

test('người không in được nhãn không có ô chọn; người tra cứu được có lối sang Tra cứu kiện', async () => {
  granted.add('packages.lookup')
  open()
  await screen.findByRole('button', { name: 'PKG-011' })
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Tra cứu kiện' })).toHaveAttribute('href', '/tra-cuu-kien')
})

test('loại kiện: chỉ loại dễ vỡ mang nhãn, không nhắc cột máy chủ không có', async () => {
  open('/loai-kien')
  const sturdy = (await screen.findByText('Thùng sữa')).closest('tr')!
  expect(sturdy).not.toHaveTextContent('Không dễ vỡ')
  expect(within(screen.getByText('Thùng ly').closest('tr')!).getByText('Dễ vỡ')).toBeInTheDocument()
  expect(headers()).not.toContain('Dễ vỡ')
  expect(screen.queryByText(/Kiện của công ty/)).not.toBeInTheDocument()
})
