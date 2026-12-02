import { expect, test } from 'vitest'
import { createFormatter } from '@/lib/format'
import { invoicePeriodLabel } from './invoice-period'

const vi = createFormatter('vi-VN')
const en = createFormatter('en-US')

test('backend gửi kỳ dạng khoảng ngày ISO (InvoiceServiceImpl.billingPeriod): hiện "từ ngày – đến ngày" theo ngôn ngữ', () => {
  expect(invoicePeriodLabel('2026-12-01/2027-01-01', vi)).toBe('01/12/2026 – 01/01/2027')
  expect(invoicePeriodLabel('2026-11-13/2026-12-13', vi)).toBe('13/11/2026 – 13/12/2026')
  expect(invoicePeriodLabel('2026-12-01/2027-01-01', en)).toBe(`${en.date('2026-12-01')} – ${en.date('2027-01-01')}`)
})

test('kỳ dạng tháng (kho mẫu, hoá đơn cũ) vẫn là tháng/năm; không có kỳ (nạp credit) là trống', () => {
  expect(invoicePeriodLabel('2026-10', vi)).toBe('10/2026')
  expect(invoicePeriodLabel('', vi)).toBe('')
})

test('chuỗi lạ không vỡ màn: trả nguyên văn', () => {
  expect(invoicePeriodLabel('Q4-2026', vi)).toBe('Q4-2026')
})
