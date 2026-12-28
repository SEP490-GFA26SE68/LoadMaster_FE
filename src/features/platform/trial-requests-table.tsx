import { createColumnHelper } from '@tanstack/react-table'
import { createContext, use, type ReactNode } from 'react'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import type { TrialRequest, TrialRequestStatus } from './trial-requests-api'
import type { Step } from './TrialRequestDialog'

export function TrialStatusBadge({ status }: { status: TrialRequestStatus }) {
  const t = useT()
  const label = t(`platform.trialRequests.status.${status}`)
  if (status === 'APPROVED') return <Badge tone="success" dot="solid">{label}</Badge>
  if (status === 'REJECTED') return <Badge tone="danger" dot="solid">{label}</Badge>
  if (status === 'PENDING_ADMIN_CREATION') return <Badge tone="cyan" dot="solid">{label}</Badge>
  return <Badge tone="warning" dot="ring">{label}</Badge>
}

/** Mở yêu cầu từ ô tên hoặc nút hành động — đi qua context (AGENTS mục 5). */
export type OpenTrialHandler = (request: TrialRequest, step?: Step) => void
export const OpenTrialContext = createContext<OpenTrialHandler | null>(null)

function CustomerCell({ request }: { request: TrialRequest }) {
  const t = useT()
  const open = use(OpenTrialContext)
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
      <button
        type="button"
        className="line-clamp-2 text-left font-medium text-primary hover:underline"
        aria-label={t('platform.trialRequests.open', { name: request.fullName })}
        onClick={() => open?.(request, 'detail')}
      >
        {request.fullName}
      </button>
      <span className="line-clamp-2 text-caption break-words text-ink-3">
        {request.companyName ?? t('platform.trialRequests.individual')}
        {request.taxCode ? ` (MST: ${request.taxCode})` : ''}
      </span>
    </span>
  )
}

function ContactCell({ request }: { request: TrialRequest }) {
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
      <span className="line-clamp-2 break-all text-ink-1">{request.email}</span>
      {request.phoneNumber ? <span className="font-mono text-caption text-ink-3">{request.phoneNumber}</span> : null}
    </span>
  )
}

function PlanCell({ request }: { request: TrialRequest }) {
  const t = useT()
  if (request.interestedPlanName === null) return <span className="text-ink-3">{t('platform.trialRequests.noPlan')}</span>
  return <span className="line-clamp-2 break-words whitespace-normal text-ink-1">{request.interestedPlanName}</span>
}

/** Dòng phụ dưới trạng thái: ai đã xử lý, hoặc rà soát tự động ra sao. Email và chi tiết ở hộp mở từ tên khách. */
function statusNote(request: TrialRequest, t: TFunction): string | null {
  if (request.status === 'APPROVED' && request.approvedByName) return t('platform.trialRequests.note.provisioned', { name: request.approvedByName })
  if (request.status === 'PENDING_ADMIN_CREATION' && request.managerReviewedByName) {
    return t('platform.trialRequests.note.reviewed', { name: request.managerReviewedByName })
  }
  if (request.aiPrecheckStatus === 'FAILED') return t('platform.trialRequests.note.precheckFailed')
  if (request.status === 'PENDING' && request.aiPrecheckStatus === 'PASSED') return t('platform.trialRequests.note.precheckPassed')
  const rejectedBy = request.status === 'REJECTED' ? (request.approvedByName ?? request.managerReviewedByName) : null
  return rejectedBy === null ? null : t('platform.trialRequests.note.rejected', { name: rejectedBy })
}

function StatusCell({ request }: { request: TrialRequest }) {
  const t = useT()
  const note = statusNote(request, t)
  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5 whitespace-normal">
      <TrialStatusBadge status={request.status} />
      {note === null ? null : <span className="line-clamp-2 text-caption break-words text-ink-3">{note}</span>}
    </span>
  )
}

/** Ngày trên, giờ dưới: hai dòng mono không tràn sang cột Trạng thái. */
function CreatedCell({ request }: { request: TrialRequest }) {
  const format = useFormat()
  return (
    <span className="flex flex-col font-mono whitespace-nowrap tabular-nums">
      <span className="text-ink-1">{format.date(request.createdAt)}</span>
      <span className="text-caption text-ink-3">{format.time(request.createdAt)}</span>
    </span>
  )
}

/** Nút phụ mở hộp chi tiết: nhãn nói việc đang chờ người xem, việc duyệt hay tạo tài khoản (nút chính) nằm trong hộp đó. */
function ActionsCell({ request }: { request: TrialRequest }) {
  const t = useT()
  const open = use(OpenTrialContext)
  const role = useAuthSafe()?.user?.role
  const waiting =
    role === 'systemManager' && request.status === 'PENDING'
      ? t('platform.trialRequests.columns.reviewBtn')
      : role === 'systemAdmin' && request.status === 'PENDING_ADMIN_CREATION'
        ? t('platform.trialRequests.columns.provisionBtn')
        : null
  return (
    <Button type="button" size="sm" variant={waiting === null ? 'ghost' : 'secondary'} onClick={() => open?.(request, 'detail')}>
      {waiting ?? t('platform.trialRequests.columns.detailBtn')}
    </Button>
  )
}

const helper = createColumnHelper<BaseTableFeatures, TrialRequest>()

export function createTrialColumns(t: TFunction) {
  const column = (id: string, header: string, meta: ColumnMeta, Cell: (props: { request: TrialRequest }) => ReactNode) =>
    helper.display({ id, header, meta, cell: (info) => <Cell request={info.row.original} /> })
  return helper.columns([
    // Khách hàng và Liên hệ không khai bề rộng: chia đều phần còn lại của bảng (tối thiểu 960 px, TrialRequestsPage)
    column('customer', t('platform.trialRequests.columns.customer'), {}, CustomerCell),
    column('contact', t('platform.trialRequests.columns.contact'), {}, ContactCell),
    column('plan', t('platform.trialRequests.columns.plan'), { width: '136px' }, PlanCell),
    column('createdAt', t('platform.trialRequests.columns.createdAt'), { width: '112px' }, CreatedCell),
    column('status', t('platform.trialRequests.columns.status'), { width: '240px' }, StatusCell),
    column('actions', t('platform.trialRequests.columns.actions'), { width: '148px' }, ActionsCell),
  ])
}
