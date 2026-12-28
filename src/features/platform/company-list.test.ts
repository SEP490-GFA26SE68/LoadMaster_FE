import { expect, test } from 'vitest'
import type { ServerCompanyRow } from './companies-server-api'
import { filterServerCompanies, PLAN_STATUS_FILTER } from './company-list'

const row = (name: string, plan: unknown) =>
  ({ company: { name, code: name, taxCode: null, billingEmail: null }, plan }) as unknown as ServerCompanyRow
const ROWS = [row('Long Bình', { status: 'ACTIVE' }), row('Phương Nam', null), row('Biển Hồ', { status: 'EXPIRED' })]
const names = (slug: string, plansLoaded = true) =>
  filterServerCompanies(ROWS, plansLoaded, { query: '', filters: { [PLAN_STATUS_FILTER]: slug } }).map((item) => item.company.name)

test('lọc theo trạng thái gói, "chưa có gói" là một lựa chọn riêng', () => {
  expect(names('')).toEqual(['Long Bình', 'Phương Nam', 'Biển Hồ'])
  expect(names('het-han')).toEqual(['Biển Hồ'])
  expect(names('chua-co-goi')).toEqual(['Phương Nam'])
})

test('chưa đọc được gói thì không lọc theo gói', () => {
  expect(names('chua-co-goi', false)).toHaveLength(3)
})
