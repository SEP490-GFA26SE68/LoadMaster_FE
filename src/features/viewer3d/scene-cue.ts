/**
 * Hoạt ảnh nhỏ của Planner: phiên phát, khung 3D vẽ một lần; `seq` tăng thì chạy lại. Bốn hoạt ảnh gồm ba loại dưới đây; loại thứ tư (thả
 * sai chỗ thì kiện trượt về) nằm trọn trong `editor/`.
 */
export type SceneCue =
  /** Phát lại xếp hàng vừa xong kiện cuối của một điểm giao: kiện của điểm sáng lên một nhịp. */
  | { kind: 'stop-loaded'; stopNumber: number; seq: number }
  /** Vừa xếp xong cả xe: camera lùi ra cho thấy cả xe. */
  | { kind: 'truck-loaded'; seq: number }
  /** Vừa duyệt phương án: cửa đóng một nhịp rồi mở lại. */
  | { kind: 'approved'; seq: number }
