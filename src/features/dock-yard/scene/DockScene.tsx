import type { DockPlans } from '../dock-plans'
import type { DockBay } from '../dock-types'

/**
 * CHỖ GHÉP HÌNH của Sân kho. Lớp hình (sân nhìn từ trong kho, soi thùng xe) viết trong thư mục này; trang `DockYardPage` không phải sửa.
 *
 * Trang lo phần còn lại: đọc dữ liệu, URL, bản chữ, nút chính, trạng thái tải / rỗng / lỗi. Cảnh chỉ nhận dữ liệu đã tính, không gọi mạng,
 * không tính luật nghiệp vụ, không có lệnh ghi. File này là chunk tải lười và nằm trong `SceneBoundary`: cảnh ném lỗi hay tải hỏng thì trang
 * bỏ cảnh, bản chữ vẫn dùng được một mình.
 *
 * - `bays`: các cửa của ngày theo giờ xuất phát (bản chữ chia cùng danh sách này thành ba nhóm, `bayGroups`). Không bao giờ rỗng (ngày trống thì trang không gắn cảnh).
 *   Mức hàng là `cargo` (0–1, `null` = không biết → không vẽ mức nào); đèn là `lamp`; xe trên đường là `road.position` —
 *   `located: false` nghĩa là chỉ biết số điểm đã giao, không được vẽ như vị trí thật.
 * - `selected`: cửa đang mở (cũng nằm trong `bays`); `null` là đang đứng ngoài sân.
 * - `plans`: phương án của chuyến đang mở, chỉ khi chuyến Đã lập kế hoạch và đã đọc xong. `thumbnail` là chỗ xếp thật của mọi kiện;
 *   `null` thì không dựng được — không vẽ kiện thay thế. Phương án có `isMockResult` mà cảnh in số thì phải kèm nhãn MOCK RESULT.
 * - `settled`: mọi nguồn của ngày đã trả lời. Chờ `true` rồi mới chạy lượt mở màn, để mức hàng không nhảy giữa chừng.
 * - `onSelect(code)`: bấm một cửa. `onBack()`: bấm vào nền để quay ra. Trang đã lo Esc và nút "Về sân kho".
 *
 * Bàn phím và focus: trang bọc cảnh trong vùng `data-dock-origin="scene"`. Mỗi cửa bấm được phải là `<button>` / `<a>` mang
 * `data-dock-bay={bay.code}` — nhờ đó mũi tên, Home, End chuyển giữa các cửa và khi quay ra con trỏ về đúng cửa vừa bấm. Hình trang trí để
 * `aria-hidden`: bản chữ ngay dưới đã nói đủ nội dung.
 */
export type DockSceneProps = {
  readonly bays: readonly DockBay[]
  readonly selected: DockBay | null
  readonly plans: DockPlans | null
  readonly settled: boolean
  /** Ngày đang xem `YYYY-MM-DD`; đổi ngày là một lượt mở màn mới. */
  readonly day: string
  readonly isToday: boolean
  readonly onSelect: (code: string) => void
  readonly onBack: () => void
}

/** Chưa có hình: không vẽ gì, không chiếm chỗ. Bản chữ của trang đứng một mình. */
export default function DockScene(_props: DockSceneProps) {
  return null
}
