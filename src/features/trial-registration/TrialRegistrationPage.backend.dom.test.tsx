import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { ApiError } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { TrialRegistrationPage } from './TrialRegistrationPage'
import * as api from './trial-registration-api'

/** Trang chỉ chạy khi nhóm `registration` nối backend; đăng nhập vẫn là kho mẫu. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['registration']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'registration',
}))

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider source="mock">
          <MemoryRouter initialEntries={['/dang-ky-trai-nghiem']}>
            <TrialRegistrationPage />
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  sessionStorage.clear()
})

afterEach(() => {
  sessionStorage.clear()
  vi.restoreAllMocks()
})

test('renders step 1 with all required fields and validates tax code format', async () => {
  renderPage()

  expect(screen.getByRole('heading', { level: 1, name: 'Đăng ký dùng thử 14 ngày' })).toBeInTheDocument()
  expect(within(screen.getByRole('list', { name: 'Các bước đăng ký' })).getByText('Thông tin công ty').closest('li')).toHaveAttribute('aria-current', 'step')
  expect(screen.queryByText('Gói trải nghiệm')).not.toBeInTheDocument()

  const user = userEvent.setup()
  const submitBtn = screen.getByRole('button', { name: 'Gửi mã xác nhận' })

  // Click submit with empty fields -> shows errors
  await user.click(submitBtn)
  expect(screen.getByText('Vui lòng nhập tên công ty')).toBeInTheDocument()
  expect(screen.getByText('Vui lòng nhập mã số thuế')).toBeInTheDocument()

  // Type invalid tax code
  const taxInput = screen.getByRole('textbox', { name: 'Mã số thuế' })
  await user.type(taxInput, '123')
  await user.click(submitBtn)
  expect(screen.getByText(/Mã số thuế phải có 10 hoặc 13 chữ số/i)).toBeInTheDocument()
})

test('filling valid info calls init API and moves to step 2 OTP', async () => {
  vi.spyOn(api, 'initGuestTrial').mockResolvedValue({
    token: 'test-token-123',
    email: 'test@company.com',
    maskedEmail: 'te***@company.com',
    otpExpiresAt: '2026-11-08T12:00:00Z',
    otpResendAllowedAt: '2026-11-08T11:01:00Z',
    message: 'Mã xác thực OTP đã được gửi.',
  })

  renderPage()
  const user = userEvent.setup()

  await user.type(screen.getByRole('textbox', { name: 'Tên công ty' }), 'Công ty ABC')
  await user.type(screen.getByRole('textbox', { name: 'Mã số thuế' }), '0101234567')
  await user.type(screen.getByRole('textbox', { name: 'Họ tên người quản trị' }), 'Nguyễn Văn B')
  await user.type(screen.getByRole('textbox', { name: 'Email nhận tài khoản' }), 'test@company.com')
  await user.type(screen.getByRole('textbox', { name: 'Số điện thoại' }), '0912345678')

  await user.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))

  expect(await screen.findByRole('heading', { level: 1, name: 'Nhập mã xác nhận' })).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Mã xác nhận 6 số' })).toBeInTheDocument()
})

test('requires phone number, strips non-digits from tax code, and shows translated error when phone number already exists in users table', async () => {
  vi.spyOn(api, 'initGuestTrial').mockRejectedValue(new ApiError('PHONE_NUMBER_ALREADY_EXISTS', { status: 409 }))

  renderPage()
  const user = userEvent.setup()

  await user.type(screen.getByRole('textbox', { name: 'Tên công ty' }), 'Công ty ABC')
  const taxInput = screen.getByRole('textbox', { name: 'Mã số thuế' })
  await user.type(taxInput, '0101abc234567')
  expect(taxInput).toHaveValue('0101234567')
  await user.type(screen.getByRole('textbox', { name: 'Họ tên người quản trị' }), 'Nguyễn Văn B')
  await user.type(screen.getByRole('textbox', { name: 'Email nhận tài khoản' }), 'test@company.com')

  // Submitting without phone number shows required error
  await user.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))
  expect(screen.getByText('Vui lòng nhập số điện thoại')).toBeInTheDocument()

  // Submitting with existing phone number displays backend duplicate phone error on field
  await user.type(screen.getByRole('textbox', { name: 'Số điện thoại' }), '0912345678')
  await user.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))
  expect(await screen.findByText('Số điện thoại này đã được sử dụng trong hệ thống.')).toBeInTheDocument()
})


/** Đi tới lúc máy chủ trả lời mã xác nhận: điền thông tin công ty, gửi mã, gõ sáu số. */
async function submitTrial(verified: api.GuestTrialVerifyResponse) {
  vi.spyOn(api, 'initGuestTrial').mockResolvedValue({
    token: 'test-token-123',
    email: 'test@company.com',
    maskedEmail: 'te***@company.com',
    otpExpiresAt: '2026-11-08T12:00:00Z',
    otpResendAllowedAt: '2026-11-08T11:01:00Z',
    message: '',
  })
  const verify = vi.spyOn(api, 'verifyGuestTrialOtp').mockResolvedValue(verified)
  renderPage()
  const user = userEvent.setup()
  await user.type(screen.getByRole('textbox', { name: 'Tên công ty' }), 'Công ty ABC')
  await user.type(screen.getByRole('textbox', { name: 'Mã số thuế' }), '0101234567')
  await user.type(screen.getByRole('textbox', { name: 'Họ tên người quản trị' }), 'Nguyễn Văn B')
  await user.type(screen.getByRole('textbox', { name: 'Email nhận tài khoản' }), 'test@company.com')
  await user.type(screen.getByRole('textbox', { name: 'Số điện thoại' }), '0912345678')
  await user.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))
  await user.type(await screen.findByRole('textbox', { name: 'Mã xác nhận 6 số' }), '123456')
  await user.click(screen.getByRole('button', { name: 'Gửi đơn dùng thử' }))
  expect(verify).toHaveBeenCalledWith({ token: 'test-token-123', otp: '123456' })
  return user
}

test('đơn được nhận: nói ai đang duyệt, gửi về email nào, và đường dừng ở mốc duyệt đơn', async () => {
  await submitTrial({ requestId: 7, status: 'PENDING', message: '' })

  expect(await screen.findByRole('heading', { level: 1, name: 'Đơn dùng thử đã gửi đi' })).toBeInTheDocument()
  expect(screen.getByText(/Đội LoadMaster đang xem đơn của Công ty ABC.*test@company\.com/)).toBeInTheDocument()
  expect(screen.getByText('Duyệt đơn').closest('li')).toHaveAttribute('aria-current', 'step')
})

test('đơn bị trả lại: nói lý do của máy chủ và sửa lại được mà không gõ lại từ đầu', async () => {
  const user = await submitTrial({ requestId: 8, status: 'REJECTED', aiPrecheckReason: 'Mã số thuế không khớp tên công ty', message: '' })

  expect(await screen.findByRole('heading', { level: 1, name: 'Đơn dùng thử chưa được nhận' })).toBeInTheDocument()
  expect(screen.getByText('Mã số thuế không khớp tên công ty')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Sửa thông tin' }))
  expect(screen.getByRole('textbox', { name: 'Tên công ty' })).toHaveValue('Công ty ABC')
})
