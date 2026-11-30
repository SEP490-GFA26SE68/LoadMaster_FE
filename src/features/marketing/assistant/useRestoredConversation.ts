import { useEffect } from 'react'
import { loadConversation } from './assistant-api'
import { assistantSession } from './assistant-session'

/**
 * Sau khi tải lại trang, cuộc trò chuyện ở app đọc lại hội thoại đã lưu của đúng người đó (`assistantSession.takeRestore`, chỉ trả **một lần** cho mỗi lần tải
 * trang — nên mở lại khung chat, hay nút mở khác dựng lên, không đọc lần nữa) và nạp chữ cũ lên đầu cuộc trò chuyện. Đặt ở khung chat (chunk lười, đã có lớp mạng),
 * không ở bundle đầu: người không mở trợ lý thì không tốn lời gọi nào. Việc nạp chạy tiếp dù khung bị gỡ giữa chừng — kết quả ghi vào phiên, không vào state của
 * thành phần — và bị bỏ nếu cuộc trò chuyện đã khác lúc nó về ("Bắt đầu lại", đổi người). Máy chủ không biết hội thoại (404) thì quên nó, bắt đầu cuộc mới; lỗi
 * khác (mất mạng, 5xx) thì chưa có chữ cũ nhưng cuộc trò chuyện vẫn nói tiếp được. Không bao giờ hiện lỗi.
 */
export function useRestoredConversation(): void {
  useEffect(() => {
    const restore = assistantSession.takeRestore()
    if (restore === null) return
    void loadConversation(restore.id).then((history) => {
      if (history.kind === 'messages') assistantSession.restoreHistory(restore, history.messages)
      else if (history.kind === 'gone') assistantSession.dropConversation(restore)
    })
  }, [])
}
