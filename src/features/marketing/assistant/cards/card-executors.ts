import type { QueryClient } from '@tanstack/react-query'
import { approveTripClaim } from '@/features/trips/trip-claims-api'
import { optimizeBackendTrip } from '@/features/trips/trips-api'
import { approveBackendLoadPlan } from '@/features/viewer3d/viewer-backend-api'
import { failureCodeOf } from '../assistant-proposal'
import { approveRoutePlan } from './card-actions-api'
import type { ActionCard, ActionCardType, CardOutcome, CardTarget } from './card-types'

/** Thứ một executor cần ngoài thẻ: kho truy vấn của app, để làm mới màn sau khi gọi. */
export type CardContext = { readonly client: QueryClient }

/**
 * Việc của một thẻ: **một lần gọi API sẵn có** của app bằng token của người đang đăng nhập, trả kết cục như máy chủ nhận. Không bao giờ ném: lỗi của lời gọi thành `FAILED`.
 * Chạy đúng một lần cho mỗi lần bấm Xác nhận — nơi gọi (`useConfirmCard`) giữ điều đó bằng `startProposal`.
 */
export type CardExecutor = (card: ActionCard, ctx: CardContext) => Promise<CardOutcome>

const DONE: CardOutcome = Object.freeze({ status: 'DONE', okCount: 1, failures: Object.freeze([]) })

/**
 * Lời gọi lỗi: `FAILED`, một dòng lỗi ở vị trí 0 kèm mã của `ApiError` (`failureCodeOf`: mã đúng dạng, còn lại `OTHER`). Mất mạng (`NETWORK_ERROR`) hay hết giờ chờ (`TIMEOUT`) là kết quả
 * **chưa biết** — lời gọi có thể đã tới máy chủ; màn nói thẳng điều đó (`AssistantActionCard`).
 */
export function failedOutcome(error: unknown): CardOutcome {
  return { status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: failureCodeOf(error) }], error }
}

/**
 * Làm mới màn sau khi gọi, như các mutation của màn tương ứng (`useApproveBackendPlanMutation`, `useApproveTripClaimMutation`, `useOptimizeBackendTripMutation`): mọi truy vấn của
 * chuyến (`['trips']` — kể cả phương án, tuyến, phiếu xin chuyến) và bảng điều khiển. Làm cả khi lỗi: lỗi "đã duyệt rồi" hay mất mạng cho thấy màn đã cũ. Đánh dấu cũ là đồng bộ (màn chuyến
 * mở ngay sau đó tải dữ liệu mới); **không chờ** tải xong, lỗi của nó bị bỏ — thẻ không kẹt ở "đang chạy" vì việc làm mới.
 */
function refresh(client: QueryClient): void {
  try {
    void Promise.all([client.invalidateQueries({ queryKey: ['trips'] }), client.invalidateQueries({ queryKey: ['dashboard'] })]).catch(() => undefined)
  } catch {
    // Chỉ là phần phụ: thẻ đã có kết cục
  }
}

async function perform({ client }: CardContext, call: () => Promise<unknown>): Promise<CardOutcome> {
  let outcome: CardOutcome
  try {
    await call()
    outcome = DONE
  } catch (error) {
    outcome = failedOutcome(error)
  }
  refresh(client)
  return outcome
}

/** Mã của `target` mà loại thẻ cần — `actionCardOf` đã bảo đảm có; thiếu thì ném, `perform` đổi thành `FAILED` mà không gọi gì. */
function targetOf({ type, target }: ActionCard, key: keyof CardTarget): string {
  const id = target?.[key]
  if (id === undefined) throw new Error(`Thẻ ${type} thiếu ${key}`)
  return id
}

/**
 * **Bảng việc của thẻ — nguồn duy nhất cho "loại nào có thẻ"** (`hasCard`): loại không có mục ở đây thì câu trả lời của máy chủ không thành thẻ nào, chỉ còn chữ. `RUN_OPTIMIZATION` là việc của
 * thẻ chạy tối ưu 3D (có credit): thêm mục của nó vào đây là xong phần "loại nào có thẻ".
 */
export const CARD_EXECUTORS: { readonly [Type in ActionCardType]?: CardExecutor } = {
  // POST /api/trips/{id}/optimize-route
  OPTIMIZE_ROUTE: (card, ctx) => perform(ctx, () => optimizeBackendTrip(card.tripId)),
  // POST /api/route-plans/{id}/approve
  APPROVE_ROUTE: (card, ctx) => perform(ctx, () => approveRoutePlan(targetOf(card, 'routePlanId'))),
  // POST /api/load-plans/{id}/approve
  APPROVE_PLAN: (card, ctx) => perform(ctx, () => approveBackendLoadPlan(targetOf(card, 'loadPlanId'))),
  // POST /api/trips/{tripId}/claims/{claimId}/approve
  APPROVE_CLAIM: (card, ctx) => perform(ctx, () => approveTripClaim(card.tripId, targetOf(card, 'claimId'))),
}

/** Loại này có thẻ chạy được không (có việc trong `CARD_EXECUTORS`). */
export const hasCard = (type: ActionCardType): boolean => CARD_EXECUTORS[type] !== undefined
