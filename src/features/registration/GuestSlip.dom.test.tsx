import { screen, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import type { SubscriptionPlan } from '@/lib/mock-db'
import { completedFields, EMPTY_COMPANY_INFO, type GuestInfoValues } from './company-info-form'
import { GuestSlip } from './GuestSlip'
import type { PaymentValues } from './payment-form'

const plan = (id: string, tier: SubscriptionPlan['tier'], priceVnd: number, monthlyCredits: number): SubscriptionPlan =>
  ({ id, tier, name: `Gói ${tier}`, priceVnd, monthlyCredits, algorithmTier: 'EP_DBLF', features: [], active: true, provisional: false }) as SubscriptionPlan
const PLANS = [plan('1', 'BASIC', 1_200_000, 3_000), plan('2', 'PRO', 3_500_000, 10_000)]

function Harness({ paying = false }: { paying?: boolean }) {
  const info = useForm<GuestInfoValues>({ defaultValues: { ...EMPTY_COMPANY_INFO, companyCode: '' } })
  const payment = useForm<PaymentValues>({ defaultValues: { planId: '1', billingCycle: 'MONTHLY' } })
  return (
    <I18nProvider>
      <input aria-label="ten" {...info.register('companyName')} />
      <input aria-label="nguoi" {...info.register('fullName')} />
      <button type="button" onClick={() => payment.setValue('billingCycle', 'YEARLY')}>nam</button>
      <GuestSlip infoForm={info} paymentForm={payment} plans={PLANS} paying={paying} />
    </I18nProvider>
  )
}

/** Dấu cách trước "₫" là khoảng trắng không ngắt. */
const money = (amount: string) => (_: string, element: Element | null) => element?.textContent?.replace(/\s/g, ' ') === `${amount} ₫` && element.children.length === 0

test('phiếu ghi ngay điều người dùng đang gõ', async () => {
  const user = userEvent.setup()
  render(<Harness />)

  await user.type(screen.getByLabelText('ten'), 'Vận tải An Phát')
  await user.type(screen.getByLabelText('nguoi'), 'Trần Văn Minh')

  expect(screen.getByRole('heading', { name: 'Phiếu đăng ký' })).toBeInTheDocument()
  expect(screen.getByText('Vận tải An Phát')).toBeInTheDocument()
  expect(screen.getByText('Trần Văn Minh, quản trị')).toBeInTheDocument()
})

test('"Đổi gói" sang gói kế tiếp rồi vòng lại gói đầu, tiền đổi theo', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  expect(screen.getByText('Gói Cơ bản')).toBeInTheDocument()
  expect(screen.getByText('3.000 credit mỗi tháng')).toBeInTheDocument()
  expect(screen.getByText(money('1.200.000'))).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Đổi gói' }))
  expect(screen.getByText('Gói Chuyên nghiệp')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByText(money('3.500.000'))).toBeInTheDocument())

  await user.click(screen.getByRole('button', { name: 'Đổi gói' }))
  expect(screen.getByText('Gói Cơ bản')).toBeInTheDocument()
})

test('trả theo năm là đúng 12 tháng, không giảm giá', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('button', { name: 'nam' }))
  expect(screen.getByText('Trả mỗi năm')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByText(money('14.400.000'))).toBeInTheDocument())
})

test('ở bước thanh toán không còn nút đổi gói trên phiếu', () => {
  render(<Harness paying />)
  expect(screen.queryByRole('button', { name: 'Đổi gói' })).not.toBeInTheDocument()
  expect(screen.getByText('Bạn sẽ sang trang VNPay để trả tiền.')).toBeInTheDocument()
})

test('dấu kiểm của ô chỉ có khi giá trị dùng được', () => {
  const empty = { ...EMPTY_COMPANY_INFO, companyCode: '' }
  expect(Object.values(completedFields(empty)).some(Boolean)).toBe(false)
  const typed = {
    companyName: 'An Phát',
    companyCode: 'AN',
    taxCode: '0312345678',
    companyAddress: ' ',
    fullName: 'Trần Văn Minh',
    email: 'minh@',
    phone: { country: 'VN' as const, number: '0988 776 655' },
  }
  expect(completedFields(typed)).toEqual({
    companyName: true,
    companyCode: false,
    taxCode: true,
    companyAddress: false,
    fullName: true,
    email: false,
    phone: true,
  })
})
