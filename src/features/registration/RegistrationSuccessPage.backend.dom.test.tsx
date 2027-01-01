import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { RegistrationSuccessPage } from './RegistrationSuccessPage'

vi.mock('./registration-capabilities', () => ({ REGISTRATION_CAPABILITIES: { publicSignUp: true } }))

function open(search: string, state?: unknown) {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={[{ pathname: '/dang-ky-thanh-cong', search, state }]}>
        <RegistrationSuccessPage />
      </MemoryRouter>
    </I18nProvider>,
  )
}

/** Máy chủ chuyển mọi giao dịch đăng ký từ VNPay về đây với đúng `orderCode`, kể cả giao dịch khách vừa huỷ. */
test('chỉ có mã giao dịch: hiện mã, không đóng dấu "Đã thanh toán"', () => {
  open('?orderCode=REG_A1')
  expect(screen.getByText('REG_A1')).toBeInTheDocument()
  expect(screen.queryByText('Đã thanh toán')).not.toBeInTheDocument()
})

test('cổng thanh toán báo mã 00: có dấu', () => {
  open('?vnp_TxnRef=REG_A1&vnp_ResponseCode=00')
  expect(screen.getByText('Đã thanh toán')).toBeInTheDocument()
})

test('cổng thanh toán báo mã 24 (khách huỷ): không dấu', () => {
  open('?vnp_TxnRef=REG_A1&vnp_ResponseCode=24')
  expect(screen.queryByText('Đã thanh toán')).not.toBeInTheDocument()
})

test('app vừa tự xác nhận giao dịch với máy chủ: có dấu', () => {
  open('?orderCode=REG_A1', { paid: true })
  expect(screen.getByText('Đã thanh toán')).toBeInTheDocument()
})

test('máy chủ báo paymentStatus=success: đã có tài khoản, có dấu', () => {
  open('?orderCode=REG_A1&paymentStatus=success')
  expect(screen.getByRole('heading', { level: 1, name: 'Công ty bạn đã có tài khoản' })).toBeInTheDocument()
  expect(screen.getByText('Đã thanh toán')).toBeInTheDocument()
})

test('máy chủ báo paymentStatus=failed: nói chưa có tài khoản, mời đăng ký lại, không hứa thư hay hoá đơn', () => {
  open('?orderCode=REG_A1&paymentStatus=failed')
  expect(screen.getByRole('heading', { level: 1, name: 'Thanh toán chưa hoàn tất' })).toBeInTheDocument()
  expect(screen.getByText(/Tài khoản của công ty bạn chưa được tạo/)).toBeInTheDocument()
  expect(screen.getByText('REG_A1')).toBeInTheDocument()
  for (const promise of ['Công ty bạn đã có tài khoản', 'Đã thanh toán', /Mật khẩu tạm đã gửi/, /Hoá đơn điện tử/]) {
    expect(screen.queryByText(promise)).not.toBeInTheDocument()
  }
  expect(screen.getByRole('link', { name: 'Đăng ký lại' })).toHaveAttribute('href', '/dang-ky')
  expect(screen.getByRole('link', { name: 'Về trang giới thiệu' })).toHaveAttribute('href', '/gioi-thieu')
  // Bước thanh toán là bước đang dở, chưa có dấu xong
  const payment = within(screen.getByRole('list', { name: 'Các bước đăng ký' })).getAllByRole('listitem')[3]
  expect(payment).toHaveAttribute('aria-current', 'step')
  expect(payment).not.toHaveTextContent('đã xong')
})

test('paymentStatus=failed thắng dấu hiệu đã trả của lần trước', () => {
  open('?orderCode=REG_A1&paymentStatus=failed', { paid: true })
  expect(screen.queryByText('Đã thanh toán')).not.toBeInTheDocument()
})
