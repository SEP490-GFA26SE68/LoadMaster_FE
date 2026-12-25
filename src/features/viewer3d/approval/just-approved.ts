import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

/** Đi cùng điều hướng tới bản vừa duyệt: phiên mới mở ra ở trọn xe, cửa đóng một nhịp, không phát lại lượt xếp từ đầu. */
export const JUST_APPROVED = { justApproved: true } as const

const saysApproved = (state: unknown) => typeof state === 'object' && state !== null && 'justApproved' in state && state.justApproved === true

/** Phiên này có mở ra từ nút Duyệt không, chốt lúc mở. Đọc xong thì bỏ khỏi lịch sử trình duyệt: tải lại trang là mở phương án như thường. */
export function useJustApproved(): boolean {
  const { state, pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  const [justApproved] = useState(() => saysApproved(state))
  // Chỉ bỏ state của chính mình: phiên cũ còn trên màn lúc duyệt tiếp không được lấy mất lời báo của phiên mới
  const cleared = useRef(!justApproved)
  useEffect(() => {
    if (cleared.current) return
    cleared.current = true
    // Người dùng đã sang màn khác trong lúc phiên này đang dựng (địa chỉ đổi trước khi React vẽ lại): thay địa chỉ lúc này là kéo họ quay về
    if (window.location.pathname !== pathname || window.location.search !== search) return
    void navigate({ pathname, search, hash }, { replace: true, state: null })
  }, [hash, navigate, pathname, search])
  return justApproved
}

/** Máy chủ duyệt bản đang mở thì giữ nguyên mã phương án nên không có phiên mới: báo một lần lúc bản chuyển sang đã duyệt. */
export function useApprovedHere(approved: boolean, onApproved: () => void) {
  const before = useRef(approved)
  useEffect(() => {
    if (approved && !before.current) onApproved()
    before.current = approved
  }, [approved, onApproved])
}
