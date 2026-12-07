import type { QueryClient } from '@tanstack/react-query'
import { approveTripClaim } from '@/features/trips/trip-claims-api'
import type { OptimizationActionScope } from '@/features/optimization/initial-optimization-action'
import { approveLoadPlan, approveRoutePlan, optimizeTripRoute } from './card-actions-api'
import { DONE_OUTCOME, failedOutcome } from './card-outcome'
import type { ActionCard, ActionCardType, CardOutcome, CardTarget, RunProgress } from './card-types'
import { runOptimization } from './run-optimization'

/**
 * Thứ một executor cần ngoài thẻ: kho truy vấn của app, để làm mới màn sau khi gọi. `run` chỉ thẻ chạy tối ưu 3D cần (nhiều bước, có credit): người bấm và nơi báo tiến độ — executor thiếu nó thì không gọi gì.
 */
export type CardContext = { readonly client: QueryClient; readonly run?: CardRunContext }

export type CardRunContext = {
  /** Phạm vi người / công ty / chuyến của hành động tối ưu trong `sessionStorage` (như màn Thiết lập tối ưu); `null` khi người bấm không thuộc công ty nào. */
  readonly scope: OptimizationActionScope | null
  /** Việc chạy còn là của người đã bấm (không bị đăng xuất, đổi người, "Bắt đầu lại" cắt)? Hỏi trước **mỗi** lời gọi. */
  readonly alive: () => boolean
  /** Báo việc chạy đang ở đâu để thẻ nói ra (`ProposalRun.progress`). */
  readonly progress: (progress: RunProgress) => void
  /**
   * Màn Thiết lập tối ưu của chính chuyến này đang mở (đọc `window.location` **lúc hỏi**, không phải đường dẫn lúc bấm)? Thẻ hỏi lại sau mỗi lần chờ trước khi lưu khoá và gọi tạo lần chạy: màn đó không thấy lần chạy của
   * thẻ, nên chen vào là hai lần tính credit. Vắng: không bao giờ mở.
   */
  readonly setupOpen?: () => boolean
}

/**
 * Việc của một thẻ: **một lần gọi API** (`card-actions-api.ts`, hay hàm sẵn có của màn tương ứng) bằng token của người đang đăng nhập, trả kết cục như máy chủ nhận. Không bao giờ ném: lỗi của lời gọi thành `FAILED`.
 * Chạy đúng một lần cho mỗi lần bấm Xác nhận — nơi gọi (`useConfirmCard`) giữ điều đó bằng `startProposal`. Riêng thẻ chạy tối ưu 3D (`run-optimization.ts`) là một lần **tạo** lần chạy cùng nhiều lần đọc trạng thái job.
 */
export type CardExecutor = (card: ActionCard, ctx: CardContext) => Promise<CardOutcome>

// `failedOutcome` ở `card-outcome.ts` (cả `run-optimization.ts` dùng); các nơi đã import nó từ đây vẫn đúng
export { failedOutcome }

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
    outcome = DONE_OUTCOME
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
 * **Bảng việc của thẻ — nguồn duy nhất cho "loại nào có thẻ"** (`hasCard`): loại không có mục ở đây thì câu trả lời của máy chủ không thành thẻ nào, chỉ còn chữ. Đủ năm loại.
 */
export const CARD_EXECUTORS: { readonly [Type in ActionCardType]?: CardExecutor } = {
  // POST /api/trips/{id}/optimize-route — 202 rồi poll job, không đọc thân A · B · C
  OPTIMIZE_ROUTE: (card, ctx) => perform(ctx, () => optimizeTripRoute(card.tripId)),
  // POST /api/route-plans/{id}/approve
  APPROVE_ROUTE: (card, ctx) => perform(ctx, () => approveRoutePlan(targetOf(card, 'routePlanId'))),
  // POST /api/trips/{id}/optimize-loading (khoá một lần, lưu trước) rồi GET /api/trips/optimization-jobs/{job} 2 giây một lần — credit: xem `run-optimization.ts`
  RUN_OPTIMIZATION: (card, ctx) => runOptimization(card, ctx),
  // POST /api/load-plans/{id}/approve — không đọc thân
  APPROVE_PLAN: (card, ctx) => perform(ctx, () => approveLoadPlan(targetOf(card, 'loadPlanId'))),
  // POST /api/trips/{tripId}/claims/{claimId}/approve
  APPROVE_CLAIM: (card, ctx) => perform(ctx, () => approveTripClaim(card.tripId, targetOf(card, 'claimId'))),
}

/** Loại này có thẻ chạy được không (có việc trong `CARD_EXECUTORS`). */
export const hasCard = (type: ActionCardType): boolean => CARD_EXECUTORS[type] !== undefined
