/** Một bụm khói ở khung đang vẽ (mét, toạ độ cảnh). Nơi tính ghi đè tại chỗ: vòng khung hình không tạo đối tượng mới. */
export type SmokeFrame = { x: number; y: number; z: number; size: number; alpha: number }

/** Nguồn khói của một khung 3D: mọi con số là hàm thuần của thời gian, `SmokePuffs` chỉ vẽ. */
export type SmokeSource = {
  /** Số bụm tối đa — cỡ của InstancedMesh, không đổi trong lúc chạy. */
  readonly count: number
  readonly time: () => number
  /** Còn bụm nào đang bay không; không thì mesh ẩn hẳn, không tốn draw call. */
  readonly active: (ms: number) => boolean
  /** Ghi bụm thứ `index` vào `out`; `false` khi bụm đó chưa sinh hoặc đã tan. */
  readonly write: (out: SmokeFrame, index: number, ms: number) => boolean
}
