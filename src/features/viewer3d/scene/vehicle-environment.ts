/**
 * Studio thu nhỏ để sơn, kính và kim loại của xe có thứ mà phản chiếu (đơn vị three, tâm là gốc). Chỉ xe nhận: kiện hàng giữ
 * nguyên màu điểm giao, nên đây không phải `scene.environment`. Thuần dữ liệu — `VehicleEnvironment` dựng và chụp một lần.
 */
export const STUDIO_SIZE: readonly [number, number, number] = [16, 10, 16]
/** Vách tối quanh studio: phản chiếu không bao giờ đen kịt. */
export const STUDIO_WALL = { token: '--cyan-950', intensity: 1.4 } as const

export type StudioPanel = {
  name: string
  /** Token màu ở `index.css`. */
  token: `--${string}`
  position: readonly [number, number, number]
  size: readonly [number, number, number]
  /** Nhân với màu (tuyến tính), quá 1 là nguồn sáng. */
  intensity: number
}

export const STUDIO_PANELS: readonly StudioPanel[] = [
  { name: 'ceiling', token: '--n-0', position: [0, 4.6, 0], size: [9, 0.1, 4], intensity: 5 },
  { name: 'side-near', token: '--n-0', position: [-1, 1.6, 7.4], size: [11, 1.6, 0.1], intensity: 3.2 },
  { name: 'side-far', token: '--cyan-100', position: [1, 1.8, -7.4], size: [11, 1.2, 0.1], intensity: 2.4 },
  { name: 'front', token: '--n-0', position: [-7.4, 2, 0], size: [0.1, 1.8, 7], intensity: 2.6 },
  // Sáng hắt từ nền lên: gầm, trục và chắn bùn đọc được hình khối
  { name: 'floor-bounce', token: '--cyan-100', position: [0, -4.6, 0], size: [10, 0.1, 8], intensity: 1.1 },
]
