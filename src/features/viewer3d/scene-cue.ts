import { DOOR_SWING_MS } from './scene/door-swing'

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

/** Nhịp sáng của các kiện thuộc điểm giao vừa xếp xong. */
export const STOP_PULSE_MS = 480
/** Duyệt xong, cửa đứng đóng bao lâu rồi mới mở lại. */
const DOOR_HOLD_MS = 1200

/** Độ sáng 0 → 1 → 0 của nhịp sáng; ngoài nhịp là 0. */
export const stopGlow = (ms: number) => ms <= 0 || ms >= STOP_PULSE_MS ? 0 : Math.sin(Math.PI * ms / STOP_PULSE_MS)

/** Cửa sau khi duyệt: 1 là đang mở, 0 là đóng hẳn; `null` là đã mở lại, trả cửa về góc nghỉ của cảnh. */
export function approvedDoor(ms: number): number | null {
  const opening = ms - DOOR_SWING_MS - DOOR_HOLD_MS
  if (opening >= DOOR_SWING_MS) return null
  return opening > 0 ? opening / DOOR_SWING_MS : Math.max(0, 1 - ms / DOOR_SWING_MS)
}
