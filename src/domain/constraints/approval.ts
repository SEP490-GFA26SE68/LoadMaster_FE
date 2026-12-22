import type { UnplacedPackage } from '@/domain/models'
import type { DeadlineStatus } from '@/domain/routing'
import type { ConstraintIssue } from './issues'

export type ApprovalInput = {
  /** Issue hiện tại của phương án (thường là `evaluateAll().issues` của constraint engine). */
  readonly issues: readonly ConstraintIssue[]
  /** Kiện chưa xếp của kết quả: còn một kiện là phương án thiếu kiện, bất kể kiện nào. */
  readonly unplacedPackages: readonly Pick<UnplacedPackage, 'packageInstanceId'>[]
  /** Revision lỗi thời — xe hoặc kiện đổi sau khi tối ưu (`isStale` của mock repository, LM-026). */
  readonly stale: boolean
}

export type ApprovalBlockers = {
  readonly canApprove: boolean
  /** Các issue mức `error` của phương án. */
  readonly issues: readonly ConstraintIssue[]
  /** Số kiện chưa xếp lên xe. */
  readonly unplacedCount: number
  readonly stale: boolean
}

/**
 * Lý do không được Duyệt: còn issue `error`, còn kiện chưa xếp (phương án thiếu kiện), hoặc revision lỗi thời. Cảnh báo (trọng tâm
 * lệch, tải trục, tỷ lệ đỡ thấp, dễ đổ, dễ trượt…) không chặn.
 */
export function approvalBlockers({ issues, unplacedPackages, stale }: ApprovalInput): ApprovalBlockers {
  const blocking = issues.filter(({ severity }) => severity === 'error')
  const unplacedCount = unplacedPackages.length
  return { canApprove: blocking.length === 0 && unplacedCount === 0 && !stale, issues: blocking, unplacedCount, stale }
}

/** Số lý do chặn Duyệt theo từng loại (D-80) — nút Duyệt nói đúng loại lý do thay vì một con số chung. */
export type BlockerSummary = {
  readonly stale: boolean
  /** Số kiện chưa xếp lên xe. */
  readonly unplaced: number
  /** Lỗi ràng buộc còn lại của phương án (chồng lấn, vượt biên, tải đè…). */
  readonly constraintErrors: number
}

export function blockerSummary({ issues, unplacedCount, stale }: Pick<ApprovalBlockers, 'issues' | 'unplacedCount' | 'stale'>): BlockerSummary {
  return { stale, unplaced: unplacedCount, constraintErrors: issues.length }
}

export type DeadlineReview<Stop> = {
  /** Điểm tới nơi sau hạn (`MISSED`), theo thứ tự đã nhận. */
  readonly missed: Stop[]
  /** Điểm sát hạn (`AT_RISK`): chỉ để hiện, không hỏi thêm. */
  readonly atRisk: Stop[]
  /** Điểm có hạn và kịp hạn (`OK`). */
  readonly onTime: Stop[]
  /** Có điểm trễ hạn: Duyệt cần người duyệt xác nhận (`force`). */
  readonly needsConfirmation: boolean
}

/**
 * Mức hạn của các điểm giao lúc Duyệt (D-80): điểm trễ hạn dự kiến không chặn nhưng phải được xác nhận, điểm sát hạn chỉ hiện thông
 * tin. Điểm không có hạn, hoặc chuyến chưa tối ưu tuyến (không điểm nào có mức hạn), không tính.
 */
export function deadlineReview<Stop extends { readonly deadlineStatus?: DeadlineStatus }>(stops: readonly Stop[]): DeadlineReview<Stop> {
  const withStatus = (status: DeadlineStatus) => stops.filter(({ deadlineStatus }) => deadlineStatus === status)
  const missed = withStatus('MISSED')
  return { missed, atRisk: withStatus('AT_RISK'), onTime: withStatus('OK'), needsConfirmation: missed.length > 0 }
}
