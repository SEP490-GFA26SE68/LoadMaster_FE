import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { useT } from '@/lib/i18n'
import type { LocationSource, TripExceptionStatus } from '@/lib/mock-db'
import type { DeadlineLevel } from './monitoring-view'

/** Chip dùng chung của màn Giám sát (FE-6-10 → FE-6-12): mức hạn, nguồn vị trí, trạng thái sự cố. */


/**
 * Mức hạn của một điểm (hoặc mức xấu nhất của chuyến). Chỉ sát hạn và trễ hạn là chip; kịp hạn, chưa biết (`UNKNOWN`: có hạn mà chưa có giờ
 * đến) và không có hạn (`null`) là chữ thường.
 */
export function DeadlineChip({ status }: { status: DeadlineLevel | null }) {
  const t = useT()
  if (status === 'MISSED' || status === 'AT_RISK') {
    return <Badge tone={status === 'MISSED' ? 'danger' : 'warning'} dot="halo">{t(`common.deadlineStatuses.${status}`)}</Badge>
  }
  return (
    <span className="text-small text-ink-2">
      {status === null ? t('monitoring.list.noDeadline') : status === 'UNKNOWN' ? t('monitoring.list.deadlineUnknown') : t(`common.deadlineStatuses.${status}`)}
    </span>
  )
}

/** Nguồn của vị trí: "Mô phỏng" hay "GPS", xám trung tính — nói một lần mỗi thẻ có hiện vị trí. */
export function SourceTag({ source }: { source: LocationSource }) {
  const t = useT()
  return <Badge shape="tag" tone="neutral">{t(`monitoring.location.sources.${source}`)}</Badge>
}

const EXCEPTION_TONE: Readonly<Record<TripExceptionStatus, BadgeTone>> = { OPEN: 'warning', ESCALATED: 'warning', RESOLVED: 'success' }

/** Trạng thái sự cố: chưa xử lý hổ phách có quầng (cần người xử lý), đã chuyển quản lý hổ phách vòng rỗng (chờ người kế tiếp), đã xử lý xanh lá. */
export function ExceptionStatusChip({ status }: { status: TripExceptionStatus }) {
  const t = useT()
  return (
    <Badge tone={EXCEPTION_TONE[status]} dot={status === 'OPEN' ? 'halo' : status === 'ESCALATED' ? 'ring' : 'solid'}>
      {t(`monitoring.exceptions.statuses.${status}`)}
    </Badge>
  )
}
