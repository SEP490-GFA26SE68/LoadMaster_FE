import { assistantSession } from './assistant-session'

/**
 * **Chuỗi bước**: Lumo dẫn điều phối viên đi hết các bước máy chủ đã định (`nextSteps` của thẻ: đưa yêu cầu → tuyến → tối ưu 3D → duyệt). Thẻ nào xong `DONE` mà còn bước tiếp **và máy chủ đã nhận lời báo
 * kết cục của nó** (`reportOutcome` trả `true` — nếu không thì máy chủ không biết thẻ đã xong, lượt sau sẽ soạn lại thẻ cũ) thì app tự gửi **một** lượt "Tiếp tục các bước còn lại" qua đường hỏi thường, hiện như tin
 * của người dùng kèm dòng nhỏ "Lumo tự tiếp tục" (`AssistantEntry.user.auto`). Máy chủ đọc kết cục trong ngữ cảnh hội thoại và soạn thẻ kế tiếp.
 *
 * Mọi chốt hỏi **sau** khi chờ lời báo — lúc đó người dùng có thể đã làm gì khác (`chainWatch` chụp mốc **đồng bộ ngay lúc bấm Xác nhận**, trước cả việc chạy, để câu gõ giữa chừng — "dừng lại" — cũng dừng chuỗi): cùng hội thoại
 * với thẻ và cùng người đã bấm; không có lượt nào đang chờ trả lời; người dùng chưa gõ câu nào từ lúc bấm; chưa "Bắt đầu lại" hay đổi người (đời của phiên); chưa quá `CHAIN_MAX` lượt tự gửi liên tiếp (một lượt người dùng tự gõ đưa bộ đếm về 0); và khung chat đang dựng
 * **và đang mở** (có nơi nhận ở `registerChainSender`, `open` của phiên) — khung đóng thì không gửi gì, kết quả vẫn nằm ở thẻ, người dùng nói tiếp bằng cách gõ. Thẻ `PARTIAL` / `FAILED` / `DISMISSED` không bao giờ gọi vào đây.
 */
export const CHAIN_MAX = 6

/** Mốc lúc người dùng bấm Xác nhận, chụp **đồng bộ** (trước việc chạy và trước khi chờ lời báo kết cục). */
export type ChainWatch = {
  readonly entryId: number
  /** Hội thoại ghi trên mục của thẻ (`cardConversationId`); `null` khi mục không còn. */
  readonly conversationId: string | null
  /** Người đã bấm Xác nhận (`signedIn` lúc bấm). */
  readonly sender: string | null
  readonly generation: number
  readonly typed: number
}

export function chainWatch(entryId: number, sender: string | null): ChainWatch {
  return { entryId, conversationId: assistantSession.cardConversationId(entryId), sender, generation: assistantSession.generation(), typed: assistantSession.typedTurns() }
}

/** Nơi nhận lượt tự gửi: khung chat của ứng dụng đăng ký khi dựng. `true` khi đã gửi; `false` khi từ chối (một lượt vừa bắt đầu). */
type ChainSender = () => boolean

let sender: ChainSender | null = null

/** Khung chat đăng ký nơi nhận; trả hàm gỡ — chỉ gỡ khi chỗ đó vẫn là của chính nó (khung mới đăng ký sau thì không bị gỡ nhầm). */
export function registerChainSender(next: ChainSender): () => void {
  sender = next
  return () => {
    if (sender === next) sender = null
  }
}

function mayContinue(watch: ChainWatch): boolean {
  const { open, pending } = assistantSession.get()
  return (
    watch.conversationId !== null &&
    assistantSession.cardConversationId(watch.entryId) === watch.conversationId &&
    assistantSession.conversationId('app') === watch.conversationId &&
    assistantSession.signedIn() === watch.sender &&
    assistantSession.generation() === watch.generation &&
    assistantSession.typedTurns() === watch.typed &&
    assistantSession.autoTurns() < CHAIN_MAX &&
    !pending &&
    open
  )
}

/**
 * Chờ lời báo kết cục (`received`) rồi, nếu máy chủ đã nhận và mọi chốt còn đúng, gửi lượt tiếp theo. Trả `true` chỉ khi đã gửi. Không bao giờ ném: lời báo hỏng là lời báo không được nhận.
 */
export async function continueChain(watch: ChainWatch, received: Promise<boolean>): Promise<boolean> {
  let taken: boolean
  try {
    taken = await received
  } catch {
    return false
  }
  if (!taken || sender === null || !mayContinue(watch)) return false
  try {
    return sender()
  } catch {
    // Khung chat hỏng giữa chừng: lượt không đi, và nơi gọi (`void continueChain(…)`) không có lời hứa bị từ chối mà không ai bắt
    return false
  }
}
