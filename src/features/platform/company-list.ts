import type { FilterField } from '@/components/FilterBar'
import type { TFunction } from '@/lib/i18n'
import { matchesQuery } from '@/lib/list-filter'
import type { CompanyOverview, SubscriptionStatus } from '@/lib/mock-db'
import type { ServerCompanyRow, ServerPlanStatus } from './companies-server-api'

/** Tìm và lọc của màn Công ty (thuần): ô tìm bỏ dấu và bộ lọc Trạng thái gói, giá trị trên URL là slug không dấu. */
export const PLAN_STATUS_FILTER = 'trang-thai-goi'
export const COMPANY_FILTERS = [PLAN_STATUS_FILTER] as const
export type CompanyFilter = (typeof COMPANY_FILTERS)[number]

/** Kho mẫu không có gói dùng thử nên không mời chọn mục đó. */
const PLAN_STATUS_SLUGS: Record<ServerPlanStatus, string> = {
  ACTIVE: 'dang-hieu-luc',
  TRIAL: 'dung-thu',
  CANCELLED: 'da-huy',
  EXPIRED: 'het-han',
}
const NO_PLAN_SLUG = 'chua-co-goi'
const MOCK_STATUSES: readonly SubscriptionStatus[] = ['ACTIVE', 'CANCELLED', 'EXPIRED']
const SERVER_STATUSES: readonly ServerPlanStatus[] = ['ACTIVE', 'TRIAL', 'CANCELLED', 'EXPIRED']

type CompanyListQuery = { readonly query: string; readonly filters: Readonly<Record<CompanyFilter, string>> }

function matchesPlan(slug: string, hasPlan: boolean, status: ServerPlanStatus | null): boolean {
  if (slug === '') return true
  if (slug === NO_PLAN_SLUG) return !hasPlan
  return hasPlan && status !== null && PLAN_STATUS_SLUGS[status] === slug
}

export function filterCompanies(rows: readonly CompanyOverview[], { query, filters }: CompanyListQuery): CompanyOverview[] {
  return rows.filter((row) =>
    matchesPlan(filters[PLAN_STATUS_FILTER], row.current !== null, row.planStatus) && matchesQuery([row.company.name, row.company.id], query))
}

/** `plansLoaded` sai thì chưa biết công ty nào có gói: bỏ qua bộ lọc gói, chỉ còn ô tìm. */
export function filterServerCompanies(rows: readonly ServerCompanyRow[], plansLoaded: boolean, { query, filters }: CompanyListQuery): ServerCompanyRow[] {
  return rows.filter((row) =>
    (!plansLoaded || matchesPlan(filters[PLAN_STATUS_FILTER], row.plan !== null, row.plan?.status ?? null))
    && matchesQuery([row.company.name, row.company.code, row.company.taxCode, row.company.billingEmail], query))
}

export function planStatusField(t: TFunction, source: 'mock' | 'server'): FilterField<CompanyFilter> {
  const options = source === 'mock'
    ? MOCK_STATUSES.map((status) => ({ value: PLAN_STATUS_SLUGS[status], label: t(`billing.plan.status.${status}`) }))
    : SERVER_STATUSES.map((status) => ({ value: PLAN_STATUS_SLUGS[status], label: t(`companies.server.planStatus.${status}`) }))
  return {
    kind: 'select',
    name: PLAN_STATUS_FILTER,
    label: t('companies.columns.planStatus'),
    allLabel: t('companies.allPlanStatuses'),
    options: [...options, { value: NO_PLAN_SLUG, label: t('companies.noPlan') }],
  }
}
