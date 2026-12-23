import type { VehicleConfig } from '@/domain/models'
import type { ScenePlacement } from '../scene-types'
import { boxCenter, boxSize, toScene, type Vec3 } from '../scene/units'
import { DRIVE_TICK_CAP_MS } from './drive-controller'
import { MAX_UNLOAD_BEATS, UNLOAD_FLIGHT_MS } from './drive-timeline'
import type { DriveSnapshot, DriveSpan, DriveStop } from './drive-types'

/** Nhấc khỏi mặt đỡ chừng này khi còn khoảng trống tới nóc. */
const LIFT_M = 0.08
/** Mốc giờ nhảy xa hơn một khung ở tốc độ cao nhất là người xem tua, không phải xe đang chạy. */
const JUMP_MS = DRIVE_TICK_CAP_MS * 4
/** Một lượt bay chồng lên tối đa chừng này nhịp dỡ, kể cả ở tốc độ ×4. */
const BEATS_IN_FLIGHT = 5

export type OutgoingBox = { id: string; stop: number; center: Vec3; size: Vec3; stuck: boolean }

/**
 * Cả nhóm đi **cùng một quãng** và nhấc cùng một nấc: kiện ra trước kiện sau nhưng cùng tốc độ nên không kiện nào đâm vào kiện kia. Quãng
 * đủ để kiện sâu nhất ra hẳn khỏi cửa.
 */
export type OutgoingGroup = { boxes: readonly OutgoingBox[]; distance: number; lift: number }

type Truck = Pick<VehicleConfig, 'innerLengthCm' | 'innerWidthCm' | 'innerHeightCm'>

function group(ids: readonly string[], stuck: ReadonlySet<string>, byId: ReadonlyMap<string, ScenePlacement>, truck: Truck): OutgoingGroup {
  const boxes = ids.flatMap((id): OutgoingBox[] => {
    const placement = byId.get(id)
    if (!placement) return []
    return [{ id, stop: placement.stop, center: boxCenter(placement, truck.innerWidthCm), size: boxSize(placement), stuck: stuck.has(id) }]
  })
  const free = boxes.filter((box) => !box.stuck)
  if (free.length === 0) return { boxes, distance: 0, lift: 0 }
  const headroom = Math.min(...free.map(({ center, size }) => toScene(truck.innerHeightCm) - center[1] - size[1] / 2))
  return {
    boxes,
    distance: Math.max(...free.map(({ center, size }) => toScene(truck.innerLengthCm) + size[0] - center[0])),
    lift: Math.max(0, Math.min(LIFT_M, headroom)),
  }
}

/** Kiện của một điểm lúc rời thùng, và nhóm kiện chắn phải đưa ra tạm rồi đặt lại. */
export function outgoingStop(stop: DriveStop, byId: ReadonlyMap<string, ScenePlacement>, truck: Truck) {
  const stuck = new Set(stop.stuckIds)
  return { order: group(stop.order, stuck, byId, truck), moved: group(stop.movedIds, stuck, byId, truck) }
}

/** Số chỗ của lưới: không cấp phát thêm lúc xe đang chạy. */
export const outgoingCapacity = (stops: readonly DriveStop[]): number =>
  Math.max(1, ...stops.map(({ order, movedIds }) => movedIds.length + BEATS_IN_FLIGHT * Math.ceil(order.length / MAX_UNLOAD_BEATS)))

/** Nhóm dời tạm đang ở phần nào của đường ra (0 trong thùng, 1 ngoài thùng); `null` khi nằm yên một chỗ. */
export function movedShare({ phase, from, to }: DriveSpan, ms: number): number | null {
  if (phase === 'clear') return (ms - from) / (to - from)
  if (phase === 'restore') return 1 - (ms - from) / (to - from)
  return null
}

export type Flight = { index: number; t: number }

/**
 * Các kiện đang bay ra. Bắt đầu theo **lúc số kiện đã dỡ thay đổi**, không theo lịch: React ẩn kiện gốc theo đúng số đó và có thể chậm vài
 * khung, nên bản bay không bao giờ hiện trước khi kiện gốc sắp ẩn. Tua đi hay tua lại thì không kiện nào bay.
 */
export function createFlights() {
  const flights: Flight[] = []
  const starts: number[] = []
  let last: { ms: number; stopIndex: number; unloaded: number } | null = null

  return {
    /** Trả về cùng một mảng ở mọi lần gọi: đọc ngay trong khung, không giữ lại. */
    step(ms: number, { stopIndex, unloaded }: Pick<DriveSnapshot, 'stopIndex' | 'unloaded'>): readonly Flight[] {
      const follows = last !== null && stopIndex === last.stopIndex && unloaded >= last.unloaded && ms >= last.ms && ms - last.ms <= JUMP_MS
      if (!follows) flights.length = starts.length = 0
      while (starts.length > 0 && ms - starts[0]! >= UNLOAD_FLIGHT_MS) { flights.shift(); starts.shift() }
      flights.forEach((flight, slot) => { flight.t = (ms - starts[slot]!) / UNLOAD_FLIGHT_MS })
      if (follows) {
        for (let index = last!.unloaded; index < unloaded; index++) { flights.push({ index, t: 0 }); starts.push(ms) }
      }
      last = { ms, stopIndex, unloaded }
      return flights
    },
  }
}
