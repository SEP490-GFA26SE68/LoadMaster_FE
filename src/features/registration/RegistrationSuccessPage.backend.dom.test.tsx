import { render, screen } from '@testing-library/react'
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
