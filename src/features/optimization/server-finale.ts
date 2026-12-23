import type { VehicleConfig } from '@/domain/models'
import { placedSummary } from '@/features/trips/run-plan-cards'
import { serverPlanThumbnail } from '@/features/trips/server-plan-thumbnail'
import type { LoadPlan } from './load-plans-backend-api'
import type { FinaleCard } from './run-stage/run-finale'

/**
 * Thẻ của cảnh kết từ chính các phương án máy chủ đã lưu: số kiện, tỷ lệ lấp đầy và hình dựng từ chỗ xếp thật (`serverPlanThumbnail`;
 * chưa biết xe hay chỗ xếp nằm ngoài lòng thùng thì không có hình). Phương án không nói kiện nào thì không có thẻ. Thuần.
 */
export function serverFinaleCards(plans: readonly LoadPlan[], vehicle: VehicleConfig | undefined): FinaleCard[] {
  const total = placedSummary(plans)?.total ?? 0
  if (total === 0) return []
  return plans.map((plan) => ({
    key: plan.id,
    label: plan.label,
    objective: plan.planType,
    placed: plan.placements.length,
    total,
    volumePercent: plan.volumePercent,
    // Cả phương án: `finaleFigure` tự bỏ mặt khuất rồi mới tới trần số mặt
    thumbnail: serverPlanThumbnail(plan, vehicle, Infinity),
  }))
}
