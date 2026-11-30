import { proposalTripPath, type AssistantProposal } from '../assistant-proposal'

/**
 * Màn Thiết lập tối ưu của chuyến (`/chuyen/{mã chuyến}/toi-uu`) — nơi nối tiếp lần chạy tối ưu 3D đã bắt đầu từ thẻ, và là nơi thẻ không được chạy chen vào: màn đó chỉ đọc hành động trong `sessionStorage` lúc dựng,
 * nên nút "Chạy tối ưu" của nó vẫn bật sau khi thẻ tạo một lần chạy, và bấm cả hai là hai lần tính credit. Dùng chung cho nút "Xem tiến độ" (`CardFrame`), thẻ chạy tối ưu 3D (`AssistantActionCard`, `useConfirmCard`).
 */
type Trip = Pick<AssistantProposal, 'tripId' | 'tripCode'>

export const setupPath = (trip: Pick<AssistantProposal, 'tripCode'>): string => `${proposalTripPath(trip)}/toi-uu`

/** Đang ở màn Thiết lập tối ưu của chuyến này: `/chuyen/{mã số}/toi-uu` hay `/chuyen/{mã chuyến}/toi-uu` (mã chuyến không phân biệt hoa thường). */
export function onSetupScreen({ tripId, tripCode }: Trip, pathname: string): boolean {
  const segment = /^\/chuyen\/([^/]+)\/toi-uu\/?$/.exec(pathname)?.[1]
  if (segment === undefined) return false
  let decoded = segment
  try {
    decoded = decodeURIComponent(segment)
  } catch {
    // đoạn đường dẫn hỏng: so nguyên văn, sẽ không khớp mã nào
  }
  return decoded === tripId || decoded.trim().toUpperCase() === tripCode.trim().toUpperCase()
}
