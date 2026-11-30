import type { Permission } from '@/features/auth/permissions'
import type { CardOutcomeDto } from '../assistant-dto'
import type { AssistantProposal } from '../assistant-proposal'

/**
 * Thẻ của Lumo ngoài thẻ "đưa yêu cầu giao vào chuyến" (kiểu cũ `AssistantProposal`, `assistant-proposal.ts`): một thẻ — một việc — một lần gọi API sẵn có
 * của app (tối ưu tuyến, duyệt tuyến, duyệt phương án xếp hàng, duyệt tài xế). Máy chủ chỉ soạn thẻ, không ghi gì; việc ghi do `card-executors.ts` làm khi người dùng bấm
 * Xác nhận. Mã số trên đường truyền là số JSON, màn giữ chuỗi như mọi mã của app.
 */
export const ACTION_CARD_TYPES = ['OPTIMIZE_ROUTE', 'APPROVE_ROUTE', 'RUN_OPTIMIZATION', 'APPROVE_PLAN', 'APPROVE_CLAIM'] as const
export type ActionCardType = (typeof ACTION_CARD_TYPES)[number]

/** Mọi loại thẻ máy chủ biết (kể cả thẻ đưa yêu cầu giao vào chuyến) — tên trong `nextSteps`. */
export const CARD_TYPES = ['ASSIGN_REQUIREMENTS', ...ACTION_CARD_TYPES] as const
export type CardType = (typeof CARD_TYPES)[number]

/** Máy chủ gửi tối đa bốn bước; thừa thì bỏ. */
export const NEXT_STEPS_MAX = 4

/** Dòng chi tiết của thẻ: mã và giá trị dạng chuỗi (định dạng từng mã ở `CardDetails.tsx`). Mã lạ, giá trị sai dạng thì bỏ cả dòng. */
export const DETAIL_CODES = [
  'OPTION', 'OBJECTIVE', 'DISTANCE_KM', 'DURATION_MIN', 'LATE_STOPS', 'STOPS', 'PACKAGES', 'VEHICLE', 'VOLUME_PERCENT', 'PLACED', 'UNPLACED', 'REHANDLING', 'DRIVER', 'DEPARTURE',
] as const
export type DetailCode = (typeof DETAIL_CODES)[number]
export type CardDetail = { readonly code: DetailCode; readonly value: string }

/**
 * Mục tiêu của một phương án tuyến như `RoutePlan.objective` của máy chủ (`RouteOptimizationService`): giá trị lạ thì dòng "Mục tiêu" không hiện, màn không in
 * chữ thô của máy chủ.
 */
export const ROUTE_OBJECTIVES = ['SHORTEST', 'AVOID_CONGESTION', 'DEADLINE_FIRST'] as const
export type RouteObjective = (typeof ROUTE_OBJECTIVES)[number]

/** Điều người dùng cần biết trước khi bấm (mã của máy chủ; chữ ở từ điển `assistant.card.warnings`). */
export const CARD_WARNINGS = ['STALES_PLANS', 'BACK_TO_DRAFT', 'NO_UNDO', 'USES_CREDIT'] as const
export type CardWarning = (typeof CARD_WARNINGS)[number]

/** Mã số của thứ thẻ tác động tới; thẻ nào cần mã nào xem `REQUIRED_TARGET`. */
export type CardTarget = { readonly routePlanId?: string; readonly loadPlanId?: string; readonly claimId?: string }

/** Mã nào của `target` mà thẻ phải có; thiếu hay sai dạng thì không có thẻ (`actionCardOf`). Loại không có mục ở đây không cần `target`. */
export const REQUIRED_TARGET: Readonly<Partial<Record<ActionCardType, keyof CardTarget>>> = {
  APPROVE_ROUTE: 'routePlanId',
  APPROVE_PLAN: 'loadPlanId',
  APPROVE_CLAIM: 'claimId',
}

export type ActionCard = {
  /** Mã thẻ của máy chủ, để báo kết cục (`reportOutcome`); `null` khi máy chủ không gửi — thẻ vẫn chạy, chỉ không báo gì. */
  readonly id: string | null
  readonly type: ActionCardType
  readonly tripId: string
  readonly tripCode: string
  /** Tên chuyến; `''` khi máy chủ không gửi — khi đó thẻ không nói tên. */
  readonly tripName: string
  readonly backToDraft: boolean
  readonly details: readonly CardDetail[]
  readonly warning: CardWarning | null
  readonly target: CardTarget | null
  /** Credit của lần chạy và số dư; `null` là máy chủ không nói (với số dư: không giới hạn hay không biết). */
  readonly creditCost: number | null
  readonly creditBalance: number | null
  /** Các bước máy chủ định dẫn tiếp sau thẻ này, theo thứ tự (chỉ loại thẻ app biết). */
  readonly nextSteps: readonly CardType[]
}

/** Thẻ trong cuộc trò chuyện: thẻ đưa yêu cầu giao vào chuyến hay một thẻ một việc. */
export type AssistantCard = AssistantProposal | ActionCard

/**
 * Quyền để nút Xác nhận hiện — đúng quyền của màn tương ứng: nút "Tối ưu tuyến" của màn chuyến (`canOptimize`, `trips.edit`), duyệt tuyến cùng màn đó, "Tối ưu xếp hàng"
 * (`canOptimizeLoading`, `optimization.run`), duyệt phương án ở Planner (`plans.approve`), duyệt phiếu xin chuyến (`canDecide`, `trips.edit`). Không có quyền thì thẻ chỉ có
 * "Bỏ qua" và một dòng nói lý do. Máy chủ vẫn kiểm lại vai trò ở mỗi API.
 */
export const CARD_PERMISSIONS: Readonly<Record<ActionCardType, Permission>> = {
  OPTIMIZE_ROUTE: 'trips.edit',
  APPROVE_ROUTE: 'trips.edit',
  RUN_OPTIMIZATION: 'optimization.run',
  APPROVE_PLAN: 'plans.approve',
  APPROVE_CLAIM: 'trips.edit',
}

/**
 * Thẻ làm phương án xếp hàng lỗi thời hay đưa chuyến về Nháp thì không gửi khi Planner đang Chỉnh sửa hay còn bản chỉnh chưa duyệt (`viewerEditing`), như thẻ đưa yêu cầu vào chuyến. Duyệt tuyến **luôn**
 * thuộc loại đó (nó làm mọi phương án xếp hàng của chuyến lỗi thời) — không dựa vào `warning`, một trường tuỳ chọn mà máy chủ có thể không gửi. Duyệt phương án có chốt riêng cho chính phương án đang
 * chỉnh (`viewerEditsPlan`, `useConfirmCard`).
 */
export const blocksWhileEditing = (card: Pick<ActionCard, 'type' | 'warning'>): boolean =>
  card.type === 'APPROVE_ROUTE' || card.warning === 'STALES_PLANS' || card.warning === 'BACK_TO_DRAFT'

/** Chữ của máy chủ trong thẻ (giá trị chi tiết, tên và mã chuyến ở tiêu đề) dài tối đa chừng này ký tự. */
export const TEXT_MAX = 200

/**
 * Cắt chữ của máy chủ tới `TEXT_MAX` ký tự, ký tự cuối là "…" — để một giá trị dài vô tận không làm vỡ bố cục. Đếm theo ký tự (điểm mã), không cắt đôi cặp thay thế. Chữ ngắn hơn giữ nguyên.
 * Chỉ dùng để **hiện**: mã chuyến dùng để tìm chuyến thì không cắt.
 */
export function clipText(text: string, max: number = TEXT_MAX): string {
  const chars = Array.from(text)
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('')}…`
}

/**
 * Kết cục của một thẻ một việc, như máy chủ nhận (`CardOutcomeDto`): `DONE` (`okCount` 1) hay `FAILED` (`okCount` 0, một dòng lỗi ở vị trí 0 kèm mã). `error` là lỗi gốc của lời gọi — chỉ để
 * màn nói lý do bằng câu của app, không bao giờ gửi đi (`wireOutcome`).
 */
export type CardOutcome = CardOutcomeDto & {
  readonly error?: unknown
  /**
   * `true`: thẻ **chưa biết** việc đã ra sao (thẻ chạy tối ưu 3D: quá 5 phút vẫn chạy, không đọc được trạng thái, có lần chạy cũ chưa rõ job, trình duyệt chặn lưu khoá, mất mạng giữa lúc tạo lần chạy) —
   * không báo gì về máy chủ, để thẻ còn `OPEN` với Lumo và việc chạy tiếp là của màn Thiết lập tối ưu. Vắng: kết cục dứt khoát, báo như mọi thẻ.
   */
  readonly unreported?: boolean
  /**
   * `true`: lần bấm **chưa bắt đầu việc gì** — màn Thiết lập tối ưu của chính chuyến này đã mở trong lúc thẻ chờ (`CardRunContext.setupOpen`), nên thẻ không lưu khoá, không gọi, không báo. Nơi gọi
   * (`useConfirmCard`) đưa thẻ về `open` như một lần bấm bị chặn; vắng: thẻ đã làm việc của nó (kể cả khi kết cục còn chưa biết, `unreported`).
   */
  readonly notStarted?: true
  /** Đường dẫn màn nên mở sau khi `DONE` (khi thẻ không còn bước tiếp); vắng thì màn chuyến. Thẻ chạy tối ưu 3D: màn So sánh của lần chạy, như màn Thiết lập tối ưu. */
  readonly openTo?: string
}

/**
 * Thẻ chạy tối ưu 3D đang ở đâu (`ProposalRun.progress`) — thẻ nói điều đó ở vùng `status`. Vắng khi đang gửi lệnh tạo lần chạy.
 * `waiting`: máy chủ đã nhận lần chạy, `status` là trạng thái job mới nhất (chỉ để tra bảng chữ `getBackendJobStatusKey`, không bao giờ in thô); `attached`: thẻ không tạo lần chạy mới mà theo
 * một lần đã có của chuyến. Các phase còn lại là **kết thúc không dứt khoát** (`CardOutcome.unreported`): `long` (quá 5 phút, hay không đọc được trạng thái), `pending` (chuyến có lần chạy cũ
 * chưa rõ job — màn Thiết lập tối ưu biết nối tiếp), `storage` (trình duyệt không lưu được khoá chống tính credit hai lần, hay không tạo được khoá), `unknown` (lời gọi tạo lần chạy mất mạng, hết giờ, 502 / 503 / 504,
 * hay phản hồi không có mã job: lần chạy có thể đã được tạo).
 */
export type RunProgress =
  | { readonly phase: 'waiting'; readonly status: string; readonly attached: boolean }
  | { readonly phase: 'long' | 'pending' | 'storage' | 'unknown' }

/** Phần của kết cục gửi tới máy chủ: chỉ enum, số và mã. */
export const wireOutcome = ({ status, okCount, failures }: CardOutcome): CardOutcomeDto => ({ status, okCount, failures })

/** Kết quả của thẻ một việc nằm ở `ProposalRun.results` dưới khoá này (thẻ đưa yêu cầu vào chuyến ghi theo mã yêu cầu). */
export const ACTION_KEY = 'action'
