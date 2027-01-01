/**
 * Hợp đồng của `POST /api/assistant/messages` (trong ứng dụng) và `POST /api/assistant/public/messages` (trang công khai). Chỉ
 * `assistant-api.ts` import file này (và `assistant-proposal.ts`, kiểu của thẻ đề xuất; `assistant-feedback.ts`, kiểu của đánh giá); kiểu của app nằm ở đó.
 */

/**
 * Điều bản web này làm được — gửi trong **cả hai** yêu cầu (một hằng chung). `open_page`: màn tự mở màn người dùng bảo mở (`navigate` của
 * câu trả lời, `pageToOpen`). `proposal`: màn vẽ được thẻ đề xuất đưa yêu cầu giao vào chuyến (`proposal` của câu trả lời, `AssistantProposalCard`). `proposal_v2`: màn vẽ
 * và chạy được các thẻ một việc — tối ưu tuyến, duyệt tuyến, duyệt phương án xếp hàng, duyệt tài xế (`AssistantActionCard`, `cards/`). Máy chủ chỉ đưa công
 * cụ tương ứng cho mô hình khi yêu cầu nói vậy (Mobile và bản web cũ thì không); máy chủ cũ bỏ qua trường lạ.
 */
export const ASSISTANT_SUPPORTS: readonly string[] = ['open_page', 'proposal', 'proposal_v2']

/** Màn đang mở: chỉ là gợi ý cho máy chủ, máy chủ không đưa tiêu đề cho mô hình. `path` chỉ có đường dẫn, không có query. */
export type AssistantPageDto = { readonly path: string; readonly title: string }

/** Planner bản máy chủ đang mở: chuyến, mã số phương án, mã kiện đang chọn. Chỉ gửi khi có Planner. */
export type AssistantViewerDto = { readonly tripCode: string; readonly loadPlanId: number; readonly selectedPackageCode: string | null }

export type AssistantMessageRequestDto = {
  readonly conversationId?: string
  readonly message: string
  readonly locale: string
  readonly page?: AssistantPageDto
  readonly viewer?: AssistantViewerDto
  readonly supports: readonly string[]
}

/** `guestKey`: mã ngẫu nhiên của phiên trình duyệt (`^[A-Za-z0-9_-]{16,64}$`), hội thoại của khách chỉ đọc tiếp được với đúng mã đó. */
export type AssistantPublicMessageRequestDto = {
  readonly conversationId?: string
  readonly message: string
  readonly locale: string
  readonly guestKey: string
  readonly supports: readonly string[]
}

/** Lệnh giao diện cho màn 3D; trường không dùng vắng. */
export type UiActionDto = {
  readonly type: string
  readonly packageCode?: string | null
  readonly preset?: string | null
  readonly step?: number | null
  readonly mode?: string | null
  readonly tab?: string | null
}

export type AssistantLinkDto = { readonly label: string; readonly to: string }

/** `offered`: trợ lý đang hỏi có chuyển cho nhân viên không. `ticketCode`: mã yêu cầu hỗ trợ đã tạo. */
export type HandoffDto = { readonly offered: boolean; readonly ticketCode: string | null }

/**
 * Một yêu cầu giao trên thẻ đề xuất. Mã số là số JSON (`Long` của máy chủ); `deadline` là `LocalDateTime` giờ máy chủ hoặc `null` (không có hạn);
 * tên khách và điểm đến có thể thiếu.
 */
export type ProposalItemDto = {
  readonly requirementId: number
  readonly customerName: string | null
  readonly destination: string | null
  readonly deadline: string | null
  readonly packages: number | null
}

/** Một dòng chi tiết của thẻ một việc: mã (`DETAIL_CODES` ở `cards/card-types.ts`) và giá trị dạng chuỗi. Mã lạ, giá trị sai dạng thì bỏ. */
export type CardDetailDto = { readonly code?: string | null; readonly value?: string | null }

/** Mã số của thứ thẻ tác động tới: `APPROVE_ROUTE` cần `routePlanId`, `APPROVE_PLAN` cần `loadPlanId`, `APPROVE_CLAIM` cần `claimId`; khoá `null` bị bỏ. */
export type CardTargetDto = { readonly routePlanId?: number | null; readonly loadPlanId?: number | null; readonly claimId?: number | null }

/**
 * Thẻ đề xuất do máy chủ soạn — **không ghi gì**; chỉ khi người dùng bấm Xác nhận, màn mới gọi API sẵn có của màn tương ứng. `type`: `ASSIGN_REQUIREMENTS` (đưa các yêu cầu giao vào
 * chuyến), hay một thẻ một việc khi yêu cầu có `proposal_v2` — `OPTIMIZE_ROUTE`, `APPROVE_ROUTE`, `RUN_OPTIMIZATION`, `APPROVE_PLAN`, `APPROVE_CLAIM` (`items` rỗng). `backToDraft`: chuyến đang Đã
 * lập kế hoạch, thêm yêu cầu sẽ bỏ thứ tự điểm giao đã chốt và tuyến. `tripName`: tên chuyến — máy chủ mới gửi, máy chủ cũ không có khoá này; thiếu hay `null` thì thẻ không nói tên. Các trường sau `items` chỉ có
 * ở máy chủ mới: `details` các dòng chi tiết, `warning` (`STALES_PLANS` · `BACK_TO_DRAFT` · `NO_UNDO` · `USES_CREDIT` hay `null`), `target`, `creditCost` và `creditBalance` (`null`: không
 * nói / không giới hạn), `nextSteps` tên các loại thẻ máy chủ định dẫn tiếp (cả thẻ đưa yêu cầu vào chuyến có thể mang `nextSteps`).
 */
export type ActionProposalDto = {
  /** Mã thẻ — máy chủ mới gửi (để báo kết cục về `…/cards/{mã}/outcome`); máy chủ cũ không có khoá này, thiếu thì thẻ không báo gì. */
  readonly id?: string | null
  readonly type: string
  readonly tripId: number
  readonly tripCode: string
  readonly tripName?: string | null
  readonly backToDraft: boolean
  readonly items?: readonly ProposalItemDto[] | null
  readonly details?: readonly CardDetailDto[] | null
  readonly warning?: string | null
  readonly target?: CardTargetDto | null
  readonly creditCost?: number | null
  readonly creditBalance?: number | null
  readonly nextSteps?: readonly string[] | null
}

export type AssistantReplyDto = {
  readonly conversationId: string
  /** Mã của chính câu trả lời này — máy chủ mới gửi, máy chủ cũ không có; vắng hay `null` là không có mã. */
  readonly replyId?: string | null
  readonly reply: string
  readonly uiActions?: readonly UiActionDto[] | null
  readonly links?: readonly AssistantLinkDto[] | null
  /** Màn người dùng vừa bảo Lumo mở: máy chủ dựng đường dẫn theo danh sách cho phép; vắng hay `null` là không có lệnh mở. */
  readonly navigate?: AssistantLinkDto | null
  /** Thẻ đề xuất kèm câu trả lời (chỉ trong ứng dụng, khi yêu cầu có `supports: ['proposal']`; thẻ một việc khi có `'proposal_v2'`); vắng hay `null` là không có thẻ. */
  readonly proposal?: ActionProposalDto | null
  readonly handoff?: HandoffDto | null
}

/**
 * Kết cục của một thẻ đề xuất, gửi tới `POST /api/assistant/conversations/{hội thoại}/cards/{thẻ}/outcome` (200 không có dữ liệu; 404 khi hội
 * thoại không phải của người gửi hay thẻ không có). Chỉ enum, số và mã `^[A-Z0-9_]{1,64}$` — máy chủ tự dựng chữ cho mô hình, từ trình duyệt không
 * nhận chữ tự do. `itemIndex`: vị trí của dòng trong `proposal.items` (0–9, tối đa 10 dòng lỗi); `okCount` 0–50.
 */
export type CardOutcomeDto = {
  readonly status: 'DONE' | 'PARTIAL' | 'FAILED' | 'DISMISSED'
  readonly okCount: number
  readonly failures: readonly { readonly itemIndex: number; readonly code: string }[]
}

/**
 * `GET /api/assistant/conversations/{mã}` (chỉ chủ hội thoại; người khác hay mã không có thì 404): chữ của hội thoại theo thứ tự gửi, không có thẻ,
 * liên kết hay lệnh mở màn. `role`: `user` hoặc `assistant`.
 */
export type AssistantConversationDto = {
  readonly conversationId: string
  readonly messages?: readonly { readonly role: string; readonly content: string; readonly createdAt?: string | null }[] | null
}

export type FeedbackRatingDto = 'UP' | 'DOWN'
export type FeedbackReasonDto = 'WRONG' | 'MISSING' | 'UNCLEAR' | 'OTHER'

/**
 * Đánh giá một câu trả lời, gửi tới `POST /api/assistant/feedback` (người đã đăng nhập) hay `POST /api/assistant/public/feedback` (khách, thêm `guestKey`; 200 không có dữ liệu).
 * Gửi lại cho cùng `replyId` là đổi ý: máy chủ giữ lần cuối. Chỉ enum và mã — không có ô ghi chú (`note` của máy chủ, tối đa 300 ký tự, bản web không dùng). `reason` chỉ đi kèm `DOWN`. 503
 * `ASSISTANT_LEARNING_UNAVAILABLE`: máy chủ chưa có bảng học — màn ẩn nút đánh giá.
 */
export type AssistantFeedbackRequestDto = {
  readonly conversationId: string
  readonly replyId: string
  readonly rating: FeedbackRatingDto
  readonly reason?: FeedbackReasonDto
}

export type AssistantPublicFeedbackRequestDto = AssistantFeedbackRequestDto & { readonly guestKey: string }

/**
 * Một lượt trả lời ở trang công khai không gọi mô hình (`SMALL_TALK`, `PREPARED`) hay một lần bấm "Hỏi Lumo chi tiết" (`ESCALATED`): chỉ
 * mức, chủ đề và ngôn ngữ — không có chữ khách gõ, mã khách hay mã hội thoại.
 */
export type AssistantRouteEventDto = {
  readonly route: 'SMALL_TALK' | 'PREPARED' | 'ESCALATED'
  readonly topicId: string | null
  readonly locale: string
}
