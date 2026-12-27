import type { CargoMark } from './cargo-marks'

/**
 * Hình của các dấu trong hộp 128 × 128, viết bằng đường nét SVG. Ảnh dấu của khung 3D (`cargo-atlas.ts`) và chú giải ở hộp Hiển thị vẽ
 * từ cùng các đường này nên không bao giờ lệch nhau. Không chữ, không số: hình thoi hàng nguy hiểm cố ý không ghi nhóm vì dữ liệu
 * không có mã nhóm.
 */
export const MARK_BOX = 128

/** `width` vắng là hình tô đặc, có là nét rộng chừng đó. */
export type MarkPath = { d: string; width?: number }

/** Sáu cánh qua tâm, mỗi cánh một cặp nhánh chữ V. */
function snowflake() {
  const point = (angle: number, along: number, aside: number) => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    return `${(64 + cos * along - sin * aside).toFixed(1)} ${(64 + sin * along + cos * aside).toFixed(1)}`
  }
  return Array.from({ length: 6 }, (_, index) => {
    const angle = Math.PI / 2 + (index * Math.PI) / 3
    return `M64 64 L${point(angle, 41, 0)} M${point(angle, 37, 12)} L${point(angle, 25, 0)} L${point(angle, 37, -12)}`
  }).join(' ')
}

/** Tấm trắng dưới dấu: vuông bo góc, riêng hàng nguy hiểm là chính hình thoi. */
export const PLATE = 'M12 3 H116 Q125 3 125 12 V116 Q125 125 116 125 H12 Q3 125 3 116 V12 Q3 3 12 3 Z'
export const DIAMOND_PLATE = 'M64 2 L126 64 L64 126 L2 64 Z'
export const platePath = (mark: CargoMark) => (mark === 'HAZARDOUS' ? DIAMOND_PLATE : PLATE)

export const MARK_SHAPES: Readonly<Record<CargoMark, readonly MarkPath[]>> = {
  // Ly có vết nứt (ISO 7000-0621)
  FRAGILE: [
    { d: 'M36 16 L92 16 C94 53 86 71 64 76 C42 71 34 53 36 16 Z', width: 8 },
    { d: 'M64 76 L64 106 M42 110 L86 110', width: 8 },
    { d: 'M58 18 L70 34 L57 45 L69 60', width: 6 },
  ],
  // Bông tuyết trong khung nét đôi
  REFRIGERATED: [
    { d: snowflake(), width: 7 },
    { d: 'M10 10 H118 V118 H10 Z M17 17 H111 V111 H17 Z', width: 3 },
  ],
  // Hình thoi viền đậm và dấu chấm than
  HAZARDOUS: [
    { d: 'M64 11 L117 64 L64 117 L11 64 Z', width: 7 },
    { d: 'M56 36 H72 L68.5 74 H59.5 Z M56.5 86.5 a7.5 7.5 0 1 0 15 0 a7.5 7.5 0 1 0 -15 0 Z' },
  ],
  // Dải niêm phong kẻ chéo vắt qua mép nắp, khoá ở dưới
  HIGH_VALUE: [
    { d: 'M18 3 L38 3 L6 35 L6 15 Z M56 3 H74 L31 46 H13 Z M92 3 H110 L67 46 H49 Z M122 9 V27 L103 46 H85 Z' },
    { d: 'M40 80 H88 V116 H40 Z' },
    { d: 'M50 80 V71 A14 14 0 0 1 78 71 V80', width: 8 },
  ],
  // Hai mũi tên hướng lên trên một vạch đáy (ISO 7000-0623)
  UPRIGHT: [
    { d: 'M42 102 L42 42 M86 102 L86 42 M20 112 L108 112', width: 9 },
    { d: 'M23 50 L42 16 L61 50 Z M67 50 L86 16 L105 50 Z' },
  ],
}
