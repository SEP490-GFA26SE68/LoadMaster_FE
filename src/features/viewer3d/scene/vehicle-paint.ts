import type { TruckBodyStyle, VanBodyStyle } from '@/types/vehicle-body-style'
import type { CabKind } from './cab-shape'
import { derive, type SceneMaterials, type TokenTone } from './materials'
import type { TruckLayout } from './truck-layout'

/**
 * Màu sơn theo loại xe để nhận ra ngay từ xa: tải nhẹ trắng, tải trung cyan nhạt, xe nặng trắng cản đen, ba trục cyan sẫm; van trắng
 * ngà, trắng, bạc ánh cyan, trắng ốp xám đậm. Chỉ lấy từ token, tránh các màu đã có nghĩa trên màn: xanh lam (đang chạy), hổ phách, đỏ.
 */
type Paint = {
  readonly body: TokenTone
  /** Cản, ốp chân thân, viền hốc bánh; cùng tông thân là cản liền màu sơn */
  readonly trim: TokenTone
}

const WHITE: TokenTone = ['--bg', '#ffffff', 0.74]
const BLACK: TokenTone = ['--n-800', '#213239', 0.62]

const CAB_PAINT: Record<CabKind, Paint> = {
  light: { body: WHITE, trim: ['--bg', '#ffffff', 0.56] },
  medium: { body: ['--cyan-200', '#9bedf2', 0.62], trim: BLACK },
  heavy: { body: WHITE, trim: BLACK },
  'heavy-tandem': { body: ['--cyan-700', '#006f81', 0.95], trim: BLACK },
}

const VAN_PAINT: Record<VanBodyStyle, Paint> = {
  VAN_MINI_FLAT: { body: ['--amber-50', '#fff6e1', 0.82], trim: ['--amber-50', '#fff6e1', 0.6] },
  VAN_MINI_HOOD: { body: ['--bg', '#ffffff', 0.86], trim: ['--n-500', '#70848b', 0.8] },
  VAN_MID: { body: ['--n-300', '#c6d4d8', 0.82], trim: ['--n-600', '#52676f', 0.9] },
  VAN_LARGE: { body: ['--bg', '#ffffff', 0.86], trim: ['--n-700', '#394d54', 0.8] },
}

export function vehiclePaint(layout: Pick<TruckLayout, 'van' | 'cabKind'>): Paint {
  return layout.van ? VAN_PAINT[layout.van.style] : CAB_PAINT[layout.cabKind ?? 'light']
}

/** Bộ màu của xe đang vẽ: sơn thân và tông cản thay theo loại xe, mọi màu khác giữ nguyên. */
export function paintedMaterials(m: SceneMaterials, layout: Pick<TruckLayout, 'van' | 'cabKind'>): SceneMaterials {
  const paint = vehiclePaint(layout)
  const body = derive(...paint.body)
  return { ...m, cab: body, vanPaint: body, trim: derive(...paint.trim) }
}

/**
 * Màu riêng của từng thân xe tải: khung và cửa bạc với thanh khoá sẫm của thùng kín, thành thép cyan của mui bạt (sẫm) và lửng (sáng hơn),
 * đông lạnh trắng. Sàn và vách phía trong giữ nguyên tối để màu điểm giao nổi lên.
 */
const BODY_PAINT: Record<TruckBodyStyle, Partial<Record<'skirt' | 'metal', TokenTone>>> = {
  TRUCK_BOX: { skirt: ['--n-400', '#9badb3', 0.7], metal: ['--n-600', '#52676f', 0.9] },
  TRUCK_CANVAS: { skirt: ['--cyan-800', '#005464', 1.1] },
  TRUCK_FLATBED: { skirt: ['--cyan-700', '#006f81', 1] },
  TRUCK_REEFER: {},
}

/** Bộ màu của thân xe tải đang vẽ: chỉ thay khung, thành và thanh kim loại, mọi màu khác giữ nguyên. */
export function bodyMaterials(m: SceneMaterials, body: TruckBodyStyle): SceneMaterials {
  const { skirt, metal } = BODY_PAINT[body]
  return { ...m, ...(skirt ? { skirt: derive(...skirt) } : null), ...(metal ? { metal: derive(...metal) } : null) }
}
