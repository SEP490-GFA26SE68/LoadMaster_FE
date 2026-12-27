/**
 * Studio thu nhỏ để sơn, kính và kim loại của xe có thứ mà phản chiếu (đơn vị three, tâm là gốc). Chỉ xe nhận: kiện hàng giữ
 * nguyên màu điểm giao, nên đây không phải `scene.environment`. Thuần dữ liệu — `studio-capture.ts` dựng và chụp ra tệp ảnh, app chỉ
 * nạp tệp đó (`vehicle-environment-map.ts`). Đổi bất cứ số hay token nào ở đây thì phải chụp lại tệp.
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

/** Cách chụp: độ nhoè, tầm gần và xa của camera, cạnh mỗi mặt (phản chiếu mờ trên sơn nên nhỏ là đủ). */
export const STUDIO_CAPTURE = { blur: 0.02, near: 0.1, far: 40, faceSize: 64 } as const

/**
 * Chữ ký của studio: hình khối, cường độ, cách chụp và **giá trị** đang có của từng token (FNV-1a, 8 chữ số hex). Tệp ảnh mang chữ ký
 * lúc chụp; test so hai bên, nên đổi `index.css` hay studio mà quên chụp lại là đỏ.
 */
export function studioSignature(tokenValue: (token: `--${string}`) => string): string {
  const painted = [STUDIO_WALL, ...STUDIO_PANELS].map((part) => ({ ...part, value: tokenValue(part.token).toLowerCase() }))
  let hash = 0x811c9dc5
  for (const char of JSON.stringify([STUDIO_SIZE, STUDIO_CAPTURE, painted])) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0
  return hash.toString(16).padStart(8, '0')
}
