import { createColumnHelper } from '@tanstack/react-table'
import { Pencil } from 'lucide-react'
import { createContext, use } from 'react'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import { Badge, type BadgeDot, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import type { CompanyOverview, SubscriptionStatus } from '@/lib/mock-db'
import { CompanyMark } from './CompanyMark'
import { PlanName } from './PlanName'

/**
 * Bảng công ty (FE-8-06). Ô có nút khai một lần ở cấp module; hàm sửa đi qua context — dựng lại mảng cột sẽ gỡ ô đang mở
 * (AGENTS mục 5, Bảng dữ liệu).
 */
export type CompaniesTableValue = { readonly canWrite: boolean; readonly onEdit: (row: CompanyOverview) => void }

export const CompaniesTableContext = createContext<CompaniesTableValue | null>(null)

function useCompaniesTable(): CompaniesTableValue {
  const value = use(CompaniesTableContext)
  if (!value) throw new Error('Ô bảng công ty phải nằm trong <CompaniesTableContext>')
  return value
}

/** Cùng nghĩa với thẻ gói của màn gói cước: đã huỷ nhưng còn hiệu lực hổ phách, hết hạn đỏ; đang hiệu lực chỉ là chữ. */
const STATUS_LOOK: Record<Exclude<SubscriptionStatus, 'ACTIVE'>, { tone: BadgeTone; dot: BadgeDot }> = {
  CANCELLED: { tone: 'warning', dot: 'ring' },
  EXPIRED: { tone: 'danger', dot: 'solid' },
}

const helper = createColumnHelper<BaseTableFeatures, CompanyOverview>()

/** Tên công ty mở form sửa; người chỉ xem không có màn nào để mở nên tên là chữ. */
function CompanyCell({ row }: { row: CompanyOverview }) {
  const { canWrite, onEdit } = useCompaniesTable()
  return (
    <span className="flex min-w-0 items-center gap-3">
      <CompanyMark name={row.company.name} />
      <span className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
        {canWrite ? (
          <button
            type="button"
            className="line-clamp-2 cursor-pointer text-left font-medium text-ink-strong underline-offset-2 hover:underline focus-visible:underline"
            onClick={() => onEdit(row)}
          >
            {row.company.name}
          </button>
        ) : (
          <span className="line-clamp-2 font-medium text-ink-strong">{row.company.name}</span>
        )}
        <span className="font-mono text-caption text-ink-3">{row.company.id}</span>
      </span>
    </span>
  )
}

function PlanCell({ row }: { row: CompanyOverview }) {
  const t = useT()
  if (row.current === null) return <span className="text-ink-3">{t('companies.noPlan')}</span>
  const { plan } = row.current
  return <PlanName name={plan.name} tier={plan.tier} />
}

function PlanStatus({ status }: { status: SubscriptionStatus }) {
  const t = useT()
  if (status === 'ACTIVE') return <span className="text-text-2">{t('billing.plan.status.ACTIVE')}</span>
  return <Badge tone={STATUS_LOOK[status].tone} dot={STATUS_LOOK[status].dot}>{t(`billing.plan.status.${status}`)}</Badge>
}

function StatusCell({ row }: { row: CompanyOverview }) {
  const t = useT()
  const format = useFormat()
  if (row.planStatus === null || row.current === null) return <span className="text-ink-3">—</span>
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      <PlanStatus status={row.planStatus} />
      <span className="text-caption text-ink-3">{t('companies.server.expires', { date: format.date(row.current.subscription.expiresAt) })}</span>
    </span>
  )
}

function UsersCell({ row }: { row: CompanyOverview }) {
  const format = useFormat()
  return <span className="font-mono text-caption text-ink-1 tabular-nums">{format.integer(row.userCount)}</span>
}

function ActionsCell({ row }: { row: CompanyOverview }) {
  const t = useT()
  const { onEdit } = useCompaniesTable()
  return (
    <Button variant="ghost" size="icon" aria-label={t('companies.actions', { name: row.company.name })} onClick={() => onEdit(row)}>
      <Pencil strokeWidth={1.5} />
    </Button>
  )
}

export function createCompanyColumns(t: TFunction, canWrite: boolean) {
  return helper.columns([
    helper.display({ id: 'company', header: t('companies.columns.company'), meta: { width: '34%' } satisfies ColumnMeta, cell: (info) => <CompanyCell row={info.row.original} /> }),
    helper.display({ id: 'plan', header: t('companies.columns.plan'), meta: { width: '24%' } satisfies ColumnMeta, cell: (info) => <PlanCell row={info.row.original} /> }),
    helper.display({ id: 'planStatus', header: t('companies.columns.planStatus'), meta: { width: '24%' } satisfies ColumnMeta, cell: (info) => <StatusCell row={info.row.original} /> }),
    helper.display({ id: 'users', header: t('companies.columns.users'), meta: { align: 'right', width: '130px' } satisfies ColumnMeta, cell: (info) => <UsersCell row={info.row.original} /> }),
    ...(canWrite
      ? [helper.display({
          id: 'actions',
          header: () => <span className="sr-only">{t('companies.columns.actions')}</span>,
          meta: { align: 'right', width: '64px' } satisfies ColumnMeta,
          cell: (info) => <ActionsCell row={info.row.original} />,
        })]
      : []),
  ])
}
