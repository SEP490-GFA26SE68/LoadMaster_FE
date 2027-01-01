import { createColumnHelper } from '@tanstack/react-table'
import { CirclePause, CirclePlay, Eye, MoreHorizontal, Pencil, UserPlus } from 'lucide-react'
import { createContext, use, type ReactNode } from 'react'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import { Badge, type BadgeDot, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/DropdownMenu'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import type { ServerCompanyRow, ServerCompanyStatus, ServerPlanStatus } from './companies-server-api'
import { CompanyMark } from './CompanyMark'
import { PlanName } from './PlanName'

/**
 * Bảng công ty khi nối backend. Ô có menu khai một lần ở cấp module; thao tác và cờ "đã đọc được gói / người dùng" đi qua context —
 * dựng lại mảng cột sẽ gỡ menu đang mở (AGENTS mục 5, Bảng dữ liệu).
 */
export type ServerCompaniesTableValue = {
  readonly plansLoaded: boolean
  readonly usersLoaded: boolean
  readonly canWrite: boolean
  readonly onView: (row: ServerCompanyRow) => void
  readonly onEdit: (row: ServerCompanyRow) => void
  readonly onCreateAdmin: (row: ServerCompanyRow) => void
  readonly onStatus: (row: ServerCompanyRow, next: 'ACTIVE' | 'SUSPENDED') => void
}

export const ServerCompaniesTableContext = createContext<ServerCompaniesTableValue | null>(null)

function useServerCompaniesTable(): ServerCompaniesTableValue {
  const value = use(ServerCompaniesTableContext)
  if (!value) throw new Error('Ô bảng công ty phải nằm trong <ServerCompaniesTableContext>')
  return value
}

type Look = { tone: BadgeTone; dot: BadgeDot }

/** Chip chỉ cho trạng thái khác thường, cùng nghĩa màu với thẻ gói của màn gói cước; "dùng thử" là chờ người kế tiếp (vòng rỗng). */
const PLAN_LOOK: Record<Exclude<ServerPlanStatus, 'ACTIVE'>, Look> = {
  TRIAL: { tone: 'info', dot: 'ring' },
  CANCELLED: { tone: 'warning', dot: 'ring' },
  EXPIRED: { tone: 'danger', dot: 'solid' },
}

const STATUS_LOOK: Record<Exclude<ServerCompanyStatus, 'ACTIVE'>, Look> = {
  SUSPENDED: { tone: 'neutral', dot: 'solid' },
  EXPIRED: { tone: 'danger', dot: 'solid' },
}

const helper = createColumnHelper<BaseTableFeatures, ServerCompanyRow>()

/** Phần chưa đọc được: gạch ngang cho mắt, chữ cho trình đọc màn hình. */
function NotLoaded() {
  const t = useT()
  return (
    <span className="text-ink-3">
      <span aria-hidden>—</span>
      <span className="sr-only">{t('companies.server.notLoaded')}</span>
    </span>
  )
}

function CompanyCell({ row }: { row: ServerCompanyRow }) {
  const { onView } = useServerCompaniesTable()
  return (
    <span className="flex min-w-0 items-center gap-3">
      <CompanyMark name={row.company.name} />
      <span className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
        <button
          type="button"
          className="line-clamp-2 cursor-pointer text-left font-medium text-ink-strong underline-offset-2 hover:underline focus-visible:underline"
          onClick={() => onView(row)}
        >
          {row.company.name}
        </button>
        <span className="font-mono text-caption text-ink-3">{row.company.code}</span>
      </span>
    </span>
  )
}

function BillingCell({ row }: { row: ServerCompanyRow }) {
  const t = useT()
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
      <span className="line-clamp-2 break-all text-ink-1">{row.company.billingEmail}</span>
      <span className="font-mono text-caption text-ink-3">{t('companies.server.taxCode', { taxCode: row.company.taxCode })}</span>
    </span>
  )
}

function PlanCell({ row }: { row: ServerCompanyRow }) {
  const t = useT()
  const { plansLoaded } = useServerCompaniesTable()
  if (!plansLoaded) return <NotLoaded />
  if (row.plan === null) return <span className="text-ink-3">{t('companies.noPlan')}</span>
  return <PlanName name={row.plan.name} tier={row.plan.tier} />
}

/** Trạng thái gói của công ty trên máy chủ — bảng công ty và hộp chi tiết công ty. */
export function ServerPlanStatusBadge({ status }: { status: ServerPlanStatus | null }) {
  const t = useT()
  if (status === null) return <Badge>{t('companies.server.statusUnknown')}</Badge>
  if (status === 'ACTIVE') return <span className="text-text-2">{t('companies.server.planStatus.ACTIVE')}</span>
  return <Badge tone={PLAN_LOOK[status].tone} dot={PLAN_LOOK[status].dot}>{t(`companies.server.planStatus.${status}`)}</Badge>
}

function PlanStatusCell({ row }: { row: ServerCompanyRow }) {
  const t = useT()
  const format = useFormat()
  const { plansLoaded } = useServerCompaniesTable()
  if (!plansLoaded) return <NotLoaded />
  if (row.plan === null) return <span className="text-ink-3" aria-hidden>—</span>
  const { status, expiresAt } = row.plan
  return (
    <span className="flex min-w-0 flex-col items-start gap-1">
      <ServerPlanStatusBadge status={status} />
      {expiresAt === null ? null : <span className="text-caption text-ink-3">{t('companies.server.expires', { date: format.date(expiresAt) })}</span>}
    </span>
  )
}

function UsersCell({ row }: { row: ServerCompanyRow }) {
  const t = useT()
  const format = useFormat()
  const { usersLoaded } = useServerCompaniesTable()
  if (!usersLoaded || row.userCount === null) return <NotLoaded />
  return (
    <span className="flex flex-col items-end gap-1">
      <span className="font-mono text-caption text-ink-1 tabular-nums">{format.integer(row.userCount)}</span>
      {row.hasAdmin === false ? <Badge tone="warning" shape="tag" outlined>{t('companies.server.noAdmin')}</Badge> : null}
    </span>
  )
}

/** Trạng thái của công ty trên máy chủ — dùng chung với màn Thông tin công ty của quản trị công ty. */
export function ServerCompanyStatusBadge({ status }: { status: ServerCompanyStatus | null }) {
  const t = useT()
  if (status === null) return <Badge>{t('companies.server.statusUnknown')}</Badge>
  if (status === 'ACTIVE') return <span className="text-text-2">{t('companies.server.status.ACTIVE')}</span>
  return <Badge tone={STATUS_LOOK[status].tone} dot={STATUS_LOOK[status].dot}>{t(`companies.server.status.${status}`)}</Badge>
}

function StatusCell({ row }: { row: ServerCompanyRow }) {
  return <ServerCompanyStatusBadge status={row.company.status} />
}

function CreatedCell({ row }: { row: ServerCompanyRow }) {
  const format = useFormat()
  if (row.company.createdAt === null) return <span className="text-ink-3" aria-hidden>—</span>
  return <span className="text-ink-2 tabular-nums">{format.date(row.company.createdAt)}</span>
}

function ActionsCell({ row }: { row: ServerCompanyRow }) {
  const t = useT()
  const { canWrite, onView, onEdit, onCreateAdmin, onStatus } = useServerCompaniesTable()
  const { status } = row.company
  if (!canWrite) {
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label={`${t('companies.server.menu.view')}: ${row.company.name}`}
        title={t('companies.server.menu.view')}
        onClick={() => onView(row)}
      >
        <Eye strokeWidth={1.5} />
      </Button>
    )
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('companies.actions', { name: row.company.name })}>
          <MoreHorizontal strokeWidth={1.5} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem onSelect={() => onView(row)}>
          <Eye strokeWidth={1.5} aria-hidden />
          {t('companies.server.menu.view')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(row)}>
          <Pencil strokeWidth={1.5} aria-hidden />
          {t('companies.server.menu.edit')}
        </DropdownMenuItem>
        {row.hasAdmin === false ? (
          <DropdownMenuItem onSelect={() => onCreateAdmin(row)}>
            <UserPlus strokeWidth={1.5} aria-hidden />
            {t('companies.server.menu.createAdmin')}
          </DropdownMenuItem>
        ) : null}
        {status === null ? null : (
          <>
            <DropdownMenuSeparator />
            {status === 'ACTIVE' ? (
              <DropdownMenuItem tone="danger" onSelect={() => onStatus(row, 'SUSPENDED')}>
                <CirclePause strokeWidth={1.5} aria-hidden />
                {t('companies.server.menu.suspend')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => onStatus(row, 'ACTIVE')}>
                <CirclePlay strokeWidth={1.5} aria-hidden />
                {t('companies.server.menu.reactivate')}
              </DropdownMenuItem>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function createServerCompanyColumns(t: TFunction) {
  const column = (id: string, header: string, meta: ColumnMeta, Cell: (props: { row: ServerCompanyRow }) => ReactNode) =>
    helper.display({ id, header, meta, cell: (info) => <Cell row={info.row.original} /> })
  return helper.columns([
    column('company', t('companies.server.columns.company'), { width: '22%' }, CompanyCell),
    column('billing', t('companies.server.columns.billing'), { width: '22%' }, BillingCell),
    column('plan', t('companies.server.columns.plan'), { width: '14%' }, PlanCell),
    column('planStatus', t('companies.server.columns.planStatus'), { width: '15%' }, PlanStatusCell),
    column('users', t('companies.server.columns.users'), { align: 'right', width: '128px' }, UsersCell),
    column('status', t('companies.server.columns.status'), { width: '148px' }, StatusCell),
    column('createdAt', t('companies.server.columns.createdAt'), { width: '120px' }, CreatedCell),
    helper.display({
      id: 'actions',
      header: () => <span className="sr-only">{t('companies.server.columns.actions')}</span>,
      meta: { align: 'right', width: '64px' } satisfies ColumnMeta,
      cell: (info) => <ActionsCell row={info.row.original} />,
    }),
  ])
}
