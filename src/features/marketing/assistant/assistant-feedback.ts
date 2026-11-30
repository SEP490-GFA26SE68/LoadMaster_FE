import type { FeedbackRatingDto, FeedbackReasonDto } from './assistant-dto'

/**
 * Đánh giá câu trả lời của Lumo — phần thuần (kiểu và hằng); việc ghi vào phiên ở `assistant-session.ts`, vòng gửi ở `useReplyFeedback.ts`, nút ở `AssistantFeedback.tsx`.
 */
export type RatingValue = FeedbackRatingDto
export type RatingReason = FeedbackReasonDto

/** Một lựa chọn của người dùng: Hữu ích (`UP`) hay Chưa tốt (`DOWN`, kèm lý do nếu đã chọn). `reason` luôn `null` với `UP`. */
export type RatingChoice = { readonly rating: RatingValue; readonly reason: RatingReason | null }

/**
 * Đánh giá của một câu trả lời, ở mục `ai` của phiên (không ở state của thành phần, nên đóng mở khung chat không làm mất và vòng gửi đang chạy không mất chỗ ghi).
 * `choice`: điều người dùng đã chọn — nút hiện theo đây. `saved`: điều máy chủ đang giữ (lần gửi thành công cuối). `sending`: có vòng gửi đang chạy. `failed`: lần gửi
 * vừa rồi lỗi (nút đã về `saved`) — màn nói một dòng, lần chọn kế tiếp xoá dòng đó.
 */
export type ReplyRating = {
  readonly choice: RatingChoice | null
  readonly saved: RatingChoice | null
  readonly sending: boolean
  readonly failed: boolean
}

/** Chưa ai chọn gì. */
export const NO_RATING: ReplyRating = { choice: null, saved: null, sending: false, failed: false }

/** Bốn lý do của "Chưa tốt", theo thứ tự hiện trên màn (nhãn ở `assistant.feedback.reasons`). */
export const RATING_REASONS: readonly RatingReason[] = ['WRONG', 'MISSING', 'UNCLEAR', 'OTHER']

export const sameChoice = (a: RatingChoice | null, b: RatingChoice | null): boolean => a?.rating === b?.rating && a?.reason === b?.reason
