import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import type { KeycloakSession } from '@/features/auth/keycloak-session'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { ProfilePage } from './ProfilePage'

const toastError = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess, warning: vi.fn(), info: vi.fn() } }))

/** Hồ sơ khi đăng nhập bằng Keycloak: danh tính là của tài khoản trên máy chủ (`/api/users/me`), tự sửa được họ tên, số điện thoại, mật khẩu. */
const session = {
  start: vi.fn(() => Promise.resolve(true)),
  login: vi.fn((_email: string, _password: string) => Promise.resolve()),
  logout: vi.fn(() => Promise.resolve()),
  token: vi.fn(() => Promise.resolve('TOKEN')),
  refreshToken: vi.fn(() => Promise.resolve('TOKEN')),
  reject: vi.fn(),
  onEnded: vi.fn(() => () => undefined),
} satisfies KeycloakSession

type Account = { fullName: string; phoneNumber: string | null }

const reply = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, text: () => Promise.resolve(JSON.stringify(body)) } as Response)

/**
 * Backend giả của tài khoản đang đăng nhập: đọc lần thứ n lấy họ tên thứ n trong `names` — như khi quản trị viên vừa sửa trên máy chủ —,
 * `PUT /api/users/me` sửa rồi các lần đọc sau theo bản đã sửa (số `null` là giữ nguyên), đổi mật khẩu sai thì 400 `PASSWORD_INCORRECT`.
 */
function backendWith(names: readonly string[], phoneNumber: string | null, more: Record<string, unknown> = {}) {
  let reads = 0
  let saved: Partial<Account> = {}
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, string | null>) : {}
    if (method === 'POST' && String(input).endsWith('/api/users/me/change-password')) {
      if (body.currentPassword !== 'mat-khau-cu') return reply(400, { success: false, code: 'PASSWORD_INCORRECT', message: 'Wrong password' })
      return reply(200, { success: true, data: null })
    }
    if (method === 'PUT') saved = { fullName: body.fullName ?? '', ...(body.phoneNumber ? { phoneNumber: body.phoneNumber } : {}) }
    const data = {
      id: 9, keycloakId: 'kc-9', username: 'kho@loadmaster.vn', email: 'kho@loadmaster.vn', fullName: names[Math.min(reads, names.length - 1)],
      phoneNumber, companyId: 1, status: 'ACTIVE', userRoleType: 'WAREHOUSE_WORKER', ...more, ...saved,
    }
    if (method === 'GET') reads += 1
    return reply(200, { success: true, data })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Thân của các lượt ghi đã gửi tới một đường, theo thứ tự. */
function sentTo(fetchMock: ReturnType<typeof backendWith>, method: string, path: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([url, init]) => String(url).endsWith(path) && init?.method === method)
    .map(([, init]) => JSON.parse(typeof init?.body === 'string' ? init.body : 'null') as unknown)
}

function renderProfile() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <AuthProvider source="keycloak" keycloak={session}>
          <MemoryRouter initialEntries={['/ho-so']}>
            <Routes>
              <Route element={<RequireAuth />}>
                <Route path="/ho-so" element={<ProfilePage />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const factsOf = (identity: HTMLElement) => [...identity.querySelectorAll('dt, dd')].map((cell) => cell.textContent)

beforeEach(() => {
  toastError.mockClear()
  toastSuccess.mockClear()
  sessionStorage.clear()
  getMockDb().restoreSession(null)
})
afterEach(() => vi.unstubAllGlobals())

test('the profile shows the server account, read again on opening, with the two forms and a way back in when the password is forgotten', async () => {
  const fetchMock = backendWith(['Trần Văn Kho', 'Trần Văn Khoa'], '0912345678')
  renderProfile()

  // Lần đọc thứ nhất là lúc mở lại phiên; mở màn thì đọc lại nên tên là tên mới nhất trên máy chủ
  const identity = await screen.findByRole('complementary', { name: 'Tài khoản' })
  expect(await within(identity).findByRole('heading', { level: 2, name: 'Trần Văn Khoa' })).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(fetchMock.mock.calls.every(([url]) => String(url).endsWith('/api/users/me'))).toBe(true)
  expect(within(identity).getByText('Nhân viên kho')).toBeInTheDocument()
  // Số điện thoại của máy chủ thay cho kho trực thuộc — kho đang có là của tài khoản mẫu đứng thay, backend chưa có kho
  expect(factsOf(identity)).toStrictEqual(['Email', 'kho@loadmaster.vn', 'Số điện thoại', '0912 345 678', 'Loại tài khoản', 'Chính thức'])

  // Form theo bản vừa đọc lại, không theo bản của lúc mở phiên
  const details = screen.getByRole('region', { name: 'Thông tin cá nhân' })
  expect(within(details).getByLabelText('Họ và tên')).toHaveValue('Trần Văn Khoa')
  expect(within(details).getByLabelText('Số điện thoại')).toHaveValue('0912 345 678')
  const security = screen.getByRole('region', { name: 'Đổi mật khẩu' })
  expect(within(security).getByLabelText('Mật khẩu hiện tại')).toBeInTheDocument()
  const link = within(security).getByRole('link', { name: 'Quên mật khẩu?' })
  expect(link).toHaveAttribute('href', '/quen-mat-khau?email=kho%40loadmaster.vn')
  expect(link).not.toHaveAttribute('target')
})

test('saving sends the name and the bare digits of the phone number, and the account on screen follows the server', async () => {
  const user = userEvent.setup()
  const fetchMock = backendWith(['Trần Văn Kho'], '0912345678')
  renderProfile()
  const details = await screen.findByRole('region', { name: 'Thông tin cá nhân' })
  const save = within(details).getByRole('button', { name: 'Lưu thay đổi' })
  expect(save).toBeDisabled()

  const name = within(details).getByLabelText('Họ và tên')
  await user.clear(name)
  await user.type(name, 'Trần Văn Khôi')
  const phone = within(details).getByLabelText('Số điện thoại')
  await user.clear(phone)
  await user.type(phone, '0987 654321')
  await user.click(save)

  const identity = screen.getByRole('complementary', { name: 'Tài khoản' })
  expect(await within(identity).findByRole('heading', { level: 2, name: 'Trần Văn Khôi' })).toBeInTheDocument()
  expect(sentTo(fetchMock, 'PUT', '/api/users/me')).toStrictEqual([{ fullName: 'Trần Văn Khôi', phoneNumber: '0987654321' }])
  expect(within(identity).getByText('0987 654 321')).toBeInTheDocument()
  expect(toastSuccess).toHaveBeenCalledWith('Đã lưu hồ sơ')
  expect(save).toBeDisabled()
})

test('an account without a phone number on the server can still change its name; the number is left alone', async () => {
  const user = userEvent.setup()
  const fetchMock = backendWith(['Trần Văn Kho'], null)
  renderProfile()
  const details = await screen.findByRole('region', { name: 'Thông tin cá nhân' })
  await user.type(within(details).getByLabelText('Họ và tên'), 'a')
  await user.click(within(details).getByRole('button', { name: 'Lưu thay đổi' }))
  await vi.waitFor(() => expect(sentTo(fetchMock, 'PUT', '/api/users/me')).toStrictEqual([{ fullName: 'Trần Văn Khoa', phoneNumber: null }]))
})

test('a number the server already has cannot be emptied (the server would keep it), and one it has in another form does not block the name', async () => {
  const user = userEvent.setup()
  const fetchMock = backendWith(['Trần Văn Kho'], '+1 415 555 0100')
  renderProfile()
  const details = await screen.findByRole('region', { name: 'Thông tin cá nhân' })
  const phone = within(details).getByLabelText('Số điện thoại')
  expect(phone).toHaveValue('+1 415 555 0100')
  await user.type(within(details).getByLabelText('Họ và tên'), 'a')
  await user.click(within(details).getByRole('button', { name: 'Lưu thay đổi' }))
  await vi.waitFor(() => expect(sentTo(fetchMock, 'PUT', '/api/users/me')).toStrictEqual([{ fullName: 'Trần Văn Khoa', phoneNumber: null }]))

  await user.clear(phone)
  await user.click(within(details).getByRole('button', { name: 'Lưu thay đổi' }))
  expect(await within(details).findByText('Nhập số điện thoại')).toBeInTheDocument()
  expect(phone).toBeInvalid()
  expect(sentTo(fetchMock, 'PUT', '/api/users/me')).toHaveLength(1)
})

test('changing the password: a wrong current password is said at its field, the right one is sent to the server', async () => {
  const user = userEvent.setup()
  const fetchMock = backendWith(['Trần Văn Kho'], null)
  renderProfile()
  const security = await screen.findByRole('region', { name: 'Đổi mật khẩu' })
  const fill = async (current: string) => {
    const field = within(security).getByLabelText('Mật khẩu hiện tại')
    await user.clear(field)
    await user.type(field, current)
  }
  await fill('sai-roi')
  await user.type(within(security).getByLabelText('Mật khẩu mới'), 'mat-khau-moi')
  await user.type(within(security).getByLabelText('Nhập lại mật khẩu mới'), 'mat-khau-moi')
  await user.click(within(security).getByRole('button', { name: 'Đổi mật khẩu' }))
  await vi.waitFor(() => expect(within(security).getByLabelText('Mật khẩu hiện tại')).toBeInvalid())

  await fill('mat-khau-cu')
  await user.click(within(security).getByRole('button', { name: 'Đổi mật khẩu' }))
  await vi.waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Đã đổi mật khẩu'))
  expect(sentTo(fetchMock, 'POST', '/api/users/me/change-password').at(-1)).toStrictEqual({ currentPassword: 'mat-khau-cu', newPassword: 'mat-khau-moi' })
  expect(within(security).getByLabelText('Mật khẩu hiện tại')).toHaveValue('')
})

test('reading the account again fails on the server: the account on screen stays and the error is said, not a sign-out', async () => {
  const fetchMock = backendWith(['Trần Văn Kho'], null)
  const first = fetchMock.getMockImplementation()
  fetchMock.mockImplementationOnce((input, init) => first!(input, init))
  fetchMock.mockImplementation(() => Promise.resolve({ ok: false, status: 503, text: () => Promise.resolve('') } as Response))
  renderProfile()
  const identity = await screen.findByRole('complementary', { name: 'Tài khoản' })
  await vi.waitFor(() => expect(toastError).toHaveBeenCalledWith('Máy chủ gặp lỗi. Thử lại sau.'))
  expect(within(identity).getByRole('heading', { level: 2, name: 'Trần Văn Kho' })).toBeInTheDocument()
  expect(session.logout).not.toHaveBeenCalled()
})

test('an account without a phone number on the server shows only the email', async () => {
  backendWith(['Trần Văn Kho'], null)
  renderProfile()
  const identity = await screen.findByRole('complementary', { name: 'Tài khoản' })
  expect(factsOf(identity)).toStrictEqual(['Email', 'kho@loadmaster.vn', 'Loại tài khoản', 'Chính thức'])
})

test('the company card shows what the server says about the company of the account, with no extra request', async () => {
  const fetchMock = backendWith(['Trần Văn Kho'], null, {
    companyName: 'Vận tải Long Bình', companyCode: 'LB', companyTaxCode: '0312345678', companyBillingEmail: 'ketoan@longbinh.vn', companyStatus: 'ACTIVE',
  })
  renderProfile()
  const company = await screen.findByRole('region', { name: 'Công ty' })
  expect(factsOf(company)).toStrictEqual([
    'Tên công ty', 'Vận tải Long Bình', 'Mã công ty', 'LB', 'Mã số thuế', '0312345678',
    'Email thanh toán', 'ketoan@longbinh.vn', 'Trạng thái', 'Đang hoạt động',
    'Vùng làm việc', 'Chưa gán vùng',
  ])
  expect(within(company).queryByRole('link')).toBeNull()
  expect(fetchMock.mock.calls.every(([url]) => String(url).endsWith('/api/users/me'))).toBe(true)
})

test('a manager with a legacy region sees company-wide scope in the profile', async () => {
  const fetchMock = backendWith(['Nguyễn Thanh Tùng'], null, {
    companyName: 'Vận tải Long Bình', userRoleType: 'MANAGER', region: 'II',
  })
  renderProfile()
  const company = await screen.findByRole('region', { name: 'Công ty' })
  expect(factsOf(company)).toStrictEqual(['Tên công ty', 'Vận tải Long Bình', 'Vùng làm việc', 'Toàn công ty'])
  expect(within(company).queryByRole('combobox')).not.toBeInTheDocument()
  expect(fetchMock.mock.calls.every(([url]) => String(url).endsWith('/api/users/me'))).toBe(true)
})

test('an account whose company the server does not name has no company card', async () => {
  backendWith(['Trần Văn Kho'], null)
  renderProfile()
  await screen.findByRole('region', { name: 'Tuỳ chọn' })
  expect(screen.queryByRole('region', { name: 'Công ty' })).toBeNull()
})
