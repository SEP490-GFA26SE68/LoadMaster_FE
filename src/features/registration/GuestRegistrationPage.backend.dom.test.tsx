import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { GuestRegistrationPage } from './GuestRegistrationPage'
import { RegistrationSuccessPage } from './RegistrationSuccessPage'
import * as api from './registration-api'

/** Trang chỉ chạy khi nhóm `registration` nối backend; đăng nhập vẫn là kho mẫu. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['registration']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'registration',
}))

function renderPage(entry = '/dang-ky') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider source="mock">
          <MemoryRouter initialEntries={[entry]}>
            <Routes>
              <Route path="/dang-ky" element={<GuestRegistrationPage />} />
              <Route path="/dang-ky-thanh-cong" element={<RegistrationSuccessPage />} />
            </Routes>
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

test('renders step 1 with companyCode and validates all required fields', async () => {
  renderPage()

  expect(screen.getByRole('heading', { level: 1, name: 'Công ty và người quản trị' })).toBeInTheDocument()

  const user = userEvent.setup()
  const submitBtn = screen.getByRole('button', { name: 'Gửi mã xác nhận' })

  // Click submit without filling fields
  await user.click(submitBtn)
  expect(screen.getByText('Vui lòng nhập tên công ty')).toBeInTheDocument()
  expect(screen.getByText('Vui lòng nhập mã công ty viết tắt')).toBeInTheDocument()
  expect(screen.getByText('Vui lòng nhập mã số thuế')).toBeInTheDocument()
  expect(screen.getByText('Vui lòng nhập họ tên người quản trị')).toBeInTheDocument()
  expect(screen.getByText('Vui lòng nhập email nhận tài khoản')).toBeInTheDocument()
})

test('gói trên URL không còn trong danh mục thì phiếu chọn sẵn gói đầu, không để trống', async () => {
  renderPage('/dang-ky?planId=khong-co')

  expect(await screen.findByRole('button', { name: 'Đổi gói' })).toBeInTheDocument()
})

test('submitting valid step 1 form passes companyCode to initRegistration', async () => {
  const initSpy = vi.spyOn(api, 'initRegistration').mockResolvedValue({
    token: 'test-paid-token-456',
    status: 'PENDING_EMAIL_VERIFY',
    companyName: 'Toàn Cầu Logistics',
    taxCode: '0109998888',
    fullName: 'Trần Văn Minh',
    email: 'admin@toancau.vn',
    maskedEmail: 'ad***@toancau.vn',
  })

  renderPage()
  const user = userEvent.setup()

  await user.type(screen.getByRole('textbox', { name: 'Tên công ty' }), 'Toàn Cầu Logistics')
  await user.type(screen.getByRole('textbox', { name: 'Mã công ty viết tắt' }), 'toancau_log')
  await user.type(screen.getByRole('textbox', { name: 'Mã số thuế' }), '0109998888')
  await user.type(screen.getByRole('textbox', { name: 'Họ tên người quản trị' }), 'Trần Văn Minh')
  await user.type(screen.getByRole('textbox', { name: 'Email nhận tài khoản' }), 'admin@toancau.vn')
  await user.type(screen.getByRole('textbox', { name: 'Số điện thoại' }), '0988776655')

  await user.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))

  expect(initSpy).toHaveBeenCalledWith(
    expect.objectContaining({
      companyName: 'Toàn Cầu Logistics',
      companyCode: 'TOANCAU_LOG',
      taxCode: '0109998888',
      fullName: 'Trần Văn Minh',
      email: 'admin@toancau.vn',
      phoneCountry: 'VN',
      phoneNumber: '0988776655',
    }),
  )
})

test('renders the phone input with its country code and rejects VN phone with 8 identical trailing digits', async () => {
  renderPage()
  const user = userEvent.setup()

  // Nút mã vùng hiện mã nước và mã vùng của Việt Nam
  expect(screen.getByRole('button', { name: 'Mã vùng' })).toHaveTextContent('VN+84')

  // Rejects 0911111111 (8 identical trailing digits)
  await user.type(screen.getByRole('textbox', { name: 'Số điện thoại' }), '0911111111')
  await user.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))
  expect(screen.getByText(/8 số cuối không được trùng nhau/i)).toBeInTheDocument()

  // Nút mã vùng mở danh sách năm nước, tên nước theo ngôn ngữ đang chọn
  await user.click(screen.getByRole('button', { name: 'Mã vùng' }))
  expect(screen.getAllByRole('option')).toHaveLength(5)
  expect(screen.getByRole('option', { name: /Nhật Bản/ })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: /Hàn Quốc/ })).toBeInTheDocument()
  await user.click(screen.getByRole('option', { name: /Singapore/i }))
  expect(screen.getByRole('button', { name: 'Mã vùng' })).toHaveTextContent('SG+65')
})

test('completes full 4-step registration and executes payment with BE BillingCycle enum without discount', async () => {
  vi.spyOn(api, 'initRegistration').mockResolvedValue({
    token: 'session-token-789',
    status: 'PENDING_EMAIL_VERIFY',
    companyName: 'Toàn Cầu Logistics',
    taxCode: '0109998888',
    fullName: 'Trần Văn Minh',
    email: 'admin@toancau.vn',
    maskedEmail: 'ad***@toancau.vn',
  })
  vi.spyOn(api, 'verifyRegistrationOtp').mockResolvedValue({
    token: 'session-token-789',
    status: 'EMAIL_VERIFIED',
    companyName: 'Toàn Cầu Logistics',
    taxCode: '0109998888',
    fullName: 'Trần Văn Minh',
    email: 'admin@toancau.vn',
  })
  vi.spyOn(api, 'acceptRegistrationPolicy').mockResolvedValue({
    token: 'session-token-789',
    status: 'POLICY_ACCEPTED',
    companyName: 'Toàn Cầu Logistics',
    taxCode: '0109998888',
    fullName: 'Trần Văn Minh',
    email: 'admin@toancau.vn',
  })
  const initPaymentSpy = vi.spyOn(api, 'initRegistrationPayment').mockResolvedValue({
    paymentUrl: '/api/payment/mock-checkout?txnRef=REG_ABC12345',
    paymentRef: 'REG_ABC12345',
    amountVnd: 24_000_000,
  })
  const mockCheckoutSpy = vi.spyOn(api, 'executeMockRegistrationCheckout').mockResolvedValue({
    success: true,
    txnRef: 'REG_ABC12345',
    callbackResult: {
      RspCode: '00',
      Message: 'Confirm Success',
    },
  })

  renderPage()
  const user = userEvent.setup()

  // Step 1
  await user.type(screen.getByRole('textbox', { name: 'Tên công ty' }), 'Toàn Cầu Logistics')
  await user.type(screen.getByRole('textbox', { name: 'Mã công ty viết tắt' }), 'toancau_log')
  await user.type(screen.getByRole('textbox', { name: 'Mã số thuế' }), '0109998888')
  await user.type(screen.getByRole('textbox', { name: 'Họ tên người quản trị' }), 'Trần Văn Minh')
  await user.type(screen.getByRole('textbox', { name: 'Email nhận tài khoản' }), 'admin@toancau.vn')
  await user.type(screen.getByRole('textbox', { name: 'Số điện thoại' }), '0988776655')
  await user.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))

  // Step 2
  const otpInput = await screen.findByRole('textbox', { name: 'Mã xác nhận 6 số' })
  await user.type(otpInput, '123456')
  await user.click(screen.getByRole('button', { name: 'Xác nhận' }))

  // Step 3
  const policyCheckbox = await screen.findByRole('checkbox')
  await user.click(policyCheckbox)
  await user.click(screen.getByRole('button', { name: 'Đồng ý và chọn gói' }))

  // Step 4: Choose 1 year cycle and submit payment
  const oneYearBtn = await screen.findByRole('button', { name: 'Trả theo năm' })
  // Credit tháng của từng gói, số có dấu chấm ngăn nghìn; Ultimate có số như mọi gói, không còn "không giới hạn".
  const plans = within(screen.getByRole('radiogroup', { name: 'Gói cước' }))
  expect(plans.getByText('3.000 credit mỗi tháng')).toBeInTheDocument()
  expect(plans.getByText('10.000 credit mỗi tháng')).toBeInTheDocument()
  expect(plans.getByText('30.000 credit mỗi tháng')).toBeInTheDocument()
  expect(screen.queryByText('Không giới hạn credit')).not.toBeInTheDocument()
  await user.click(oneYearBtn)
  await user.click(screen.getByRole('button', { name: 'Thanh toán qua VNPay' }))

  expect(initPaymentSpy).toHaveBeenCalledWith({
    token: 'session-token-789',
    planId: 1,
    billingCycle: 'YEARLY',
  })
  expect(mockCheckoutSpy).toHaveBeenCalledWith('REG_ABC12345')

  expect(await screen.findByRole('heading', { level: 1, name: 'Công ty bạn đã có tài khoản' })).toBeInTheDocument()
  expect(screen.getByText(/REG_ABC12345/i)).toBeInTheDocument()
})

test('allows going back from step 4 payment to step 3 policy and re-accepting policy to return to payment', async () => {
  vi.spyOn(api, 'initRegistration').mockResolvedValue({
    token: 'tok-back',
    status: 'PENDING_EMAIL_VERIFY',
    companyName: 'Toàn Cầu Logistics',
    taxCode: '0109998888',
    fullName: 'Trần Văn Minh',
    email: 'admin@toancau.vn',
    maskedEmail: 'ad***@toancau.vn',
  })
  vi.spyOn(api, 'verifyRegistrationOtp').mockResolvedValue({
    token: 'tok-back',
    status: 'EMAIL_VERIFIED',
    companyName: 'Toàn Cầu Logistics',
    taxCode: '0109998888',
    fullName: 'Trần Văn Minh',
    email: 'admin@toancau.vn',
  })
  const acceptSpy = vi.spyOn(api, 'acceptRegistrationPolicy').mockResolvedValue({
    token: 'tok-back',
    status: 'PAYMENT_PENDING',
    companyName: 'Toàn Cầu Logistics',
    taxCode: '0109998888',
    fullName: 'Trần Văn Minh',
    email: 'admin@toancau.vn',
  })

  renderPage()
  const user = userEvent.setup()

  await user.type(screen.getByRole('textbox', { name: 'Tên công ty' }), 'Toàn Cầu Logistics')
  await user.type(screen.getByRole('textbox', { name: 'Mã công ty viết tắt' }), 'TEST_CO')
  await user.type(screen.getByRole('textbox', { name: 'Mã số thuế' }), '0109998888')
  await user.type(screen.getByRole('textbox', { name: 'Họ tên người quản trị' }), 'Trần Văn Minh')
  await user.type(screen.getByRole('textbox', { name: 'Email nhận tài khoản' }), 'admin@toancau.vn')
  await user.type(screen.getByRole('textbox', { name: 'Số điện thoại' }), '0988776655')
  await user.click(screen.getByRole('button', { name: 'Gửi mã xác nhận' }))

  await user.type(await screen.findByRole('textbox', { name: 'Mã xác nhận 6 số' }), '123456')
  await user.click(screen.getByRole('button', { name: 'Xác nhận' }))

  await user.click(await screen.findByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: 'Đồng ý và chọn gói' }))

  // Step 4 -> Go back to Step 3
  expect(await screen.findByRole('button', { name: 'Thanh toán qua VNPay' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Quay lại' }))

  // Step 3 -> Re-accept policy -> back to Step 4
  await user.click(await screen.findByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: 'Đồng ý và chọn gói' }))
  expect(await screen.findByRole('button', { name: 'Thanh toán qua VNPay' })).toBeInTheDocument()
  expect(acceptSpy).toHaveBeenCalledTimes(2)
})
