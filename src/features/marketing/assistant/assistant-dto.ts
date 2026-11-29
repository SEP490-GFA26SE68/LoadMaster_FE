/**
 * Hợp đồng của `POST /api/assistant/messages` (trong ứng dụng) và `POST /api/assistant/public/messages` (trang công khai). Chỉ
 * `assistant-api.ts` import file này; kiểu của app nằm ở đó.
 */

/**
 * Điều bản web này làm được — gửi trong **cả hai** yêu cầu (một hằng chung). `open_page`: màn tự mở màn người dùng bảo mở (`navigate` của
 * câu trả lời, `pageToOpen`). Máy chủ chỉ đưa công cụ tương ứng cho mô hình khi yêu cầu nói vậy (Mobile và bản web cũ thì không); máy chủ
 * cũ bỏ qua trường lạ.
 */
export const ASSISTANT_SUPPORTS: readonly string[] = ['open_page']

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

export type AssistantReplyDto = {
  readonly conversationId: string
  readonly reply: string
  readonly uiActions?: readonly UiActionDto[] | null
  readonly links?: readonly AssistantLinkDto[] | null
  /** Màn người dùng vừa bảo Lumo mở: máy chủ dựng đường dẫn theo danh sách cho phép; vắng hay `null` là không có lệnh mở. */
  readonly navigate?: AssistantLinkDto | null
  readonly handoff?: HandoffDto | null
}

/**
 * Một lượt trả lời ở trang công khai không gọi mô hình (`SMALL_TALK`, `PREPARED`) hay một lần bấm "Hỏi Lumo chi tiết" (`ESCALATED`): chỉ
 * mức, chủ đề và ngôn ngữ — không có chữ khách gõ, mã khách hay mã hội thoại.
 */
export type AssistantRouteEventDto = {
  readonly route: 'SMALL_TALK' | 'PREPARED' | 'ESCALATED'
  readonly topicId: string | null
  readonly locale: string
}
