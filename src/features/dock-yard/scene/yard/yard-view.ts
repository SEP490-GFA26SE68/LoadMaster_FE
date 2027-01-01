import type { BayLamp, DockBay } from '../../dock-types'

/**
 * Luật thuần của cảnh sân: trạng thái một cửa vẽ thành gì, cửa to bao nhiêu, cửa nào được dựng, máy quay tiến vào đâu. Mọi số dài là mét của
 * cảnh dựng, trừ khi ghi px. Không đọc DOM.
 */

/** Bề ngang một khoang cửa của ảnh dựng. */
export const DOOR_M = 3.4
/** Chiều cao cảnh luôn thấy: từ sàn trước cửa (−1,55) tới khoảng hở trên bảng điện tử. */
const VIEW_M = 7.5
const TOP_M = 5.95
/** Số ảnh mức hàng trong thùng. */
const CARGO_STEPS = 12
/** Máy quay khi tiến vào một cửa: cao tâm nhìn và phần cao lấy vào khung. Khung thấp (chữ nằm dưới hình) thì chỉ lấy đuôi xe. */
const CLOSE_UP = { aim: 2.5, tall: 6.2 }
const TIGHT_CLOSE_UP = { aim: 1.8, tall: 4.1 }
const MAX_ZOOM = 2.3
const PHONE_PX = 768

export type DoorLook = {
  readonly shutter: 'open' | 'shut'
  readonly truck: 'in' | 'out'
  /** Hai cánh thùng xe: khép khi kho báo xếp XONG, không phải khi phương án được duyệt. */
  readonly leaves: 'open' | 'shut'
  readonly tail: boolean
  readonly belt: boolean
  /** Khu chờ trước cửa: 0 là trống. */
  readonly queue: 0 | 1 | 2 | 3
  /** Ảnh mức hàng: 0 là không vẽ hàng. */
  readonly cargo: number
  readonly lamp: BayLamp
}

type Drawn = Pick<DockBay, 'state' | 'lamp' | 'work' | 'cargo'>

/** Có một kiện là thấy hàng, còn thiếu một kiện thì chưa đầy. */
function cargoStep(cargo: number | null): number {
  if (cargo === null || cargo <= 0) return 0
  return cargo >= 1 ? CARGO_STEPS : Math.min(CARGO_STEPS - 1, Math.max(1, Math.round(cargo * CARGO_STEPS)))
}

function queueOf({ work }: Drawn): DoorLook['queue'] {
  if (!work) return 0
  const waiting = (work.step === 'staging' ? work.done : work.total - work.done) / work.total
  return Math.min(3, Math.ceil(waiting * 3)) as DoorLook['queue']
}

export function doorLook(bay: Drawn): DoorLook {
  const gone = bay.state === 'inTransit' || bay.state === 'delivered'
  const isDraft = bay.state === 'draft'
  return {
    shutter: isDraft ? 'shut' : 'open',
    truck: gone || isDraft ? 'out' : 'in',
    leaves: gone || bay.state === 'loaded' ? 'shut' : 'open',
    tail: bay.state === 'inTransit',
    belt: bay.work?.step === 'loading' && bay.work.done < bay.work.total,
    queue: queueOf(bay),
    cargo: cargoStep(bay.cargo),
    lamp: bay.lamp,
  }
}

export type YardLayout = {
  /** Bề ngang một cửa, px. */
  readonly door: number
  /** Số px của một mét. */
  readonly metre: number
  /** Mép dưới khung nằm ở cao độ này (mét, âm là dưới mặt dock). */
  readonly floor: number
  /** Số khoang còn thấy ở mỗi bên của cửa đang mở. */
  readonly around: number
  /** Cửa trống thêm vào mỗi bên: đủ lấp khung lúc ít chuyến và lúc mở cửa đầu, cửa cuối của dãy. */
  readonly spare: number
}

/** Máy quay tiến vào một cửa phóng to bao nhiêu. */
function closeUpScale({ width, height, panel, metre }: { width: number; height: number; panel: number; metre: number }): number {
  const view = panel > 0 ? CLOSE_UP : TIGHT_CLOSE_UP
  return Math.min(height / (view.tall * metre), (width - panel) / (4.2 * metre), MAX_ZOOM)
}

export function yardLayout({ width, height, doors, panel = 0 }: { width: number; height: number; doors: number; panel?: number }): YardLayout {
  const tallest = (height / VIEW_M) * DOOR_M
  const narrow = width < PHONE_PX
  const wanted = narrow ? width * 0.8 : Math.max(236, width / 6, Math.min(width / (doors + 0.6), 420))
  const door = Math.max(1, Math.round(Math.min(wanted, tallest)))
  const metre = door / DOOR_M
  const around = Math.ceil((width + panel) / 2 / (door * closeUpScale({ width, height, panel, metre })) - 0.5)
  return {
    door,
    metre,
    floor: Math.min(-1.55, Math.max(-2.7, TOP_M - height / metre)),
    around,
    spare: Math.max(narrow ? 1 : 2, around, Math.ceil((width / door - doors) / 2)),
  }
}

/** Chuyến (đếm từ 0, lẻ được) đứng giữa khung lúc mở sân: đủ chỗ thì giữa dãy, tràn thì bắt đầu từ chuyến đầu tiên. */
export function firstCentre({ width, door, doors }: { width: number; door: number; doors: number }): number {
  if (doors * door <= width) return doors / 2
  return width < PHONE_PX ? 0.5 : width / door / 2 - 0.3
}

/** Vị trí cuộn để chuyến `centre` đứng giữa khung. */
export const railScroll = (centre: number, { door, spare }: YardLayout, width: number) => (spare + centre) * door - width / 2

export type DoorRange = { readonly from: number; readonly to: number }

/** Cửa (kể cả cửa trống) cần dựng hình: cửa chạm khung nhìn và mỗi bên thêm một. */
export function doorsInView({ scroll, width, door, count }: { scroll: number; width: number; door: number; count: number }): DoorRange {
  const first = Math.floor(scroll / door)
  const last = Math.ceil((scroll + width) / door) - 1
  return { from: Math.max(0, first - 1), to: Math.min(count - 1, last + 1) }
}

export type Camera = { readonly x: number; readonly y: number; readonly scale: number }

/** Phép biến đổi của dãy cửa khi máy quay tiến vào một cửa: tâm cửa về giữa phần khung bảng thông tin không che. */
export function openCamera({ width, height, panel, metre, floor, yardHeight, doorCenter }: {
  width: number
  height: number
  /** Bề ngang bảng thông tin đè lên khung, px. */
  panel: number
  metre: number
  floor: number
  /** Chiều cao sân lúc chưa mở cửa, px: gốc đo của dãy cửa. */
  yardHeight: number
  /** Tâm cửa tính từ mép trái khung, px. */
  doorCenter: number
}): Camera {
  const view = panel > 0 ? CLOSE_UP : TIGHT_CLOSE_UP
  const scale = closeUpScale({ width, height, panel, metre })
  const aim = yardHeight - (view.aim - floor) * metre
  return { scale, x: (width - panel) / 2 - doorCenter * scale, y: height / 2 - aim * scale }
}

/** Chỗ đứng của xe trên dải đường (px từ mép trái): theo phần tuyến đã đi (tăng dần), giữ khoảng cách để nhãn không đè nhau. */
export function roadSlots(progress: readonly number[], { width, truck, gap }: { width: number; truck: number; gap: number }): { width: number; slots: number[] } {
  const total = Math.max(width, progress.length * gap + 20)
  const margin = (gap - truck) / 2
  const last = total - margin - truck
  let previous = -Infinity
  const slots = progress.map((part, index) => {
    const wanted = Math.max(margin + part * (last - margin), previous + gap)
    previous = Math.min(wanted, last - (progress.length - 1 - index) * gap)
    return previous
  })
  return { width: total, slots }
}

export const LIGHTS = ['day', 'gold', 'night'] as const
export type Light = (typeof LIGHTS)[number]

const VIETNAM_OFFSET_MIN = 7 * 60
/** Phút trong ngày theo giờ Việt Nam. */
export const vietnamMinute = (at: Date) => (((at.getTime() / 60_000 + VIETNAM_OFFSET_MIN) % 1440) + 1440) % 1440

/** Ánh sáng ngoài trời theo giờ Việt Nam: bình minh và hoàng hôn là nắng vàng. */
export function dayLight(at: Date): Light {
  const minute = vietnamMinute(at)
  if (minute < 340 || minute >= 1105) return 'night'
  return minute < 430 || minute >= 1005 ? 'gold' : 'day'
}
