import type { TruckBodyStyle } from '@/types/vehicle-body-style'
import { headboardHeight, sidePair, WALL_GAP, type BodyPiece, type BodyTone, type Span } from './body-pieces'
import type { ContainerBox } from './container-structure'

/** Mặt trong của đèn, tính từ vách: nằm trong mảnh nó gắn vào, vì mảnh đó đã lùi khỏi vách `WALL_GAP`. */
const BACK = WALL_GAP * 2

/**
 * Đèn kích thước ở góc trên của thân xe tải (hệ góc thùng): hai đèn hổ phách phía trước, hai đèn đỏ phía sau, đối xứng qua giữa xe. Mọi
 * đèn nằm ngoài hai vách bên nên không đứng trước hàng và không đè lên cụm lạnh; đèn sau của hai thân có cánh cửa nằm trên mép nóc nên cánh
 * mở không quét trúng. Đèn nhô ra khỏi mảnh nó gắn vào, không mặt nào trùng nhau. Thuần, không Three.js.
 */
export function clearanceLights(body: TruckBodyStyle, { length: L, width: W, height: H }: ContainerBox): BodyPiece[] {
  const lamps = (x: Span, y: Span, out: Span, tone: BodyTone) => sidePair(W, x, y, out, tone)
  if (body === 'TRUCK_FLATBED') {
    // Xe lửng không có nóc: cả bốn đèn trên đầu hai trụ của tấm chắn đầu, đỏ quay về phía sau
    const top: Span = [headboardHeight(H), headboardHeight(H) + 0.05]
    return [...lamps([-0.064, -0.03], top, [0, 0.062], 'marker'), ...lamps([-0.03, 0], top, [0, 0.062], 'tailLight')]
  }
  if (body === 'TRUCK_CANVAS') {
    return [...lamps([-0.062, -0.01], [H - 0.11, H - 0.06], [BACK, 0.062], 'marker'), ...lamps([L - 0.055, L + 0.014], [H - 0.11, H - 0.05], [BACK, 0.062], 'tailLight')]
  }
  if (body === 'TRUCK_REEFER') {
    return [...lamps([-0.1, -0.05], [H - 0.075, H - 0.02], [0.05, 0.1], 'marker'), ...lamps([L - 0.06, L + 0.017], [H + 0.004, H + 0.06], [BACK, 0.077], 'tailLight')]
  }
  return [...lamps([-0.057, -0.004], [H - 0.06, H - 0.002], [BACK, 0.057], 'marker'), ...lamps([L - 0.08, L + 0.015], [H + 0.005, H + 0.05], [BACK, 0.057], 'tailLight')]
}
