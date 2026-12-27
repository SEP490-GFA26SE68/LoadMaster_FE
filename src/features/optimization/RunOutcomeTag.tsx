import { Badge } from '@/components/ui/Badge'
import { useT } from '@/lib/i18n'

/**
 * Nhãn "Lỗi thời" của một lần chạy trong các danh sách lịch sử: chuyến đổi xe, kiện hay thứ tự điểm sau lần chạy. Chỉ mang màu "cần bạn" khi
 * lần chạy giữ bản đã duyệt (`approved`) — bản đó hết hiệu lực, phải tối ưu và duyệt lại; lần chạy khác thì xám.
 */
export function StaleRunTag({ approved }: { approved: boolean }) {
  const t = useT()
  return <Badge shape="tag" tone={approved ? 'warning' : 'neutral'} outlined={approved}>{t('serverPlans.plans.stale')}</Badge>
}

/**
 * Tình trạng của một lần chạy, nhiều nhất một nhãn: lỗi thời đứng trước, không thì đã duyệt, chờ duyệt. Còn lại là chữ: bản đã duyệt của lần
 * lỗi thời, số kiện chưa xếp của lần còn hiệu lực.
 */
export function RunOutcomeTag({ stale, approved, pending = null, unplaced }: {
  stale: boolean
  /** Chữ "Đã duyệt …" khi lần chạy có bản đã duyệt. */
  approved: string | null
  /** Chữ "Chờ duyệt" khi lần chạy đang chờ duyệt. */
  pending?: string | null
  /** Số kiện chưa xếp của phương án xếp được nhiều nhất. */
  unplaced: number
}) {
  const t = useT()
  if (stale) {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <StaleRunTag approved={approved !== null} />
        {approved ? <span className="text-small text-ink-2">{approved}</span> : null}
      </span>
    )
  }
  if (approved) return <Badge shape="tag" tone="cyan" dot>{approved}</Badge>
  return (
    <>
      {pending ? <Badge shape="tag" tone="warning" dot="ring">{pending}</Badge> : null}
      {unplaced > 0 ? <span className="text-small text-warning">{t('serverPlans.plans.unplaced', { count: unplaced })}</span> : null}
    </>
  )
}
