import type { ConstraintEngineInput, EngineEvaluation, PlacementPatch } from '@/domain/constraints'
import { expandPackages, type PackageInstance } from '@/domain/cargo'
import { gt, lt, orientDimensions, ORIENTATION_CODES, roundCm, roundKg, type OrientationCode } from '@/domain/geometry'
import type { CargoPackage, PackagePlacement, VehicleConfig } from '@/domain/models'

/** Số ngẫu nhiên tất định: cùng hạt giống thì cùng dãy số ở mọi máy; hai hạt giống liền nhau cho hai dãy không giống nhau. */
export function mulberry32(seed: number): () => number {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Random = () => number
const between = (next: Random, low: number, high: number) => low + next() * (high - low)
const whole = (next: Random, low: number, high: number) => Math.floor(between(next, low, high + 1))
const pick = <T>(next: Random, list: readonly T[]): T => list[Math.floor(next() * list.length)]!
/** Một nửa số đo là số tròn, nửa còn lại lẻ tới 0,1 cm — sai số dấu phẩy động chỉ lộ ở số lẻ. */
const measure = (next: Random, low: number, high: number) => (next() < 0.5 ? whole(next, low, high) : roundCm(between(next, low, high)))

function randomVehicle(next: Random): VehicleConfig {
  const innerLengthCm = measure(next, 300, 800)
  const innerWidthCm = measure(next, 160, 250)
  const innerHeightCm = measure(next, 160, 270)
  const obstacles = Array.from({ length: whole(next, 0, 4) }, (_, index): VehicleConfig['obstacles'][number] => {
    const loadBearing = next() < 0.5
    const lengthCm = measure(next, 30, 140), widthCm = measure(next, 15, 60), heightCm = measure(next, 10, 70)
    return {
      id: `OBS-00${index + 1}`,
      type: 'OTHER',
      xCm: roundCm(next() * (innerLengthCm - lengthCm)),
      yCm: next() < 0.5 ? 0 : roundCm(innerWidthCm - widthCm),
      zCm: next() < 0.8 ? 0 : roundCm(innerHeightCm - heightCm),
      lengthCm, widthCm, heightCm, loadBearing,
      ...(loadBearing && next() < 0.7 ? { maxTopLoadKg: whole(next, 0, 80) } : {}),
    }
  })
  const axle = (id: string, positionXCm: number) => ({ id, name: id, positionXCm, emptyLoadKg: whole(next, 500, 1500), maxLoadKg: whole(next, 1200, 4000) })
  return {
    id: 'VEHICLE-RND', name: 'Xe ngẫu nhiên', innerLengthCm, innerWidthCm, innerHeightCm,
    maxPayloadKg: 5000, doorWidthCm: innerWidthCm, doorHeightCm: innerHeightCm, doorPosition: 'REAR', clearanceCm: 0, obstacles,
    ...(next() < 0.7 ? { axles: [axle('AXLE-1', -100), axle('AXLE-2', roundCm(innerLengthCm * 0.7))] } : {}),
  }
}

function randomPackage(next: Random, index: number): CargoPackage {
  const orientations = ORIENTATION_CODES.filter(() => next() < 0.6)
  return {
    id: `PKG-${String(index + 1).padStart(3, '0')}`,
    name: `Kiện ${index + 1}`,
    lengthCm: measure(next, 20, 120), widthCm: measure(next, 20, 90), heightCm: measure(next, 15, 90),
    weightKg: roundKg(between(next, 0.5, 70)),
    quantity: whole(next, 1, 18),
    allowedOrientations: orientations.length > 0 ? orientations : ['LWH'],
    keepUpright: next() < 0.3,
    fragilityLevel: 'LOW',
    stackable: next() < 0.85,
    maxTopLoadKg: whole(next, 0, 160),
    maxStackCount: whole(next, 1, 6),
    minSupportRatio: pick(next, [0.5, 0.7, 0.8, 1]),
    deliveryStop: whole(next, 1, 5),
    priority: 1,
    mustLoad: false,
  }
}

/** Độ hở quanh ngưỡng chạm mặt 0,2 cm: chạm đúng, lệch trong ngưỡng, đúng ngưỡng, vừa quá ngưỡng, lơ lửng. */
const GAPS = [0, 0, 0, 0, 0, 0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 4] as const

/** Vật đỡ dưới chân kiện: hàng đã đặt và vật cản, cùng một dạng hộp. */
type Slab = { xCm: number; yCm: number; topCm: number; lengthCm: number; widthCm: number }

/**
 * Đặt một kiện: phần lớn rơi xuống nóc hàng hoặc vật cản bên dưới trên lưới thô (nhiều mặt chạm nhau), số ít đặt bừa để có đủ loại lỗi.
 * `depth` > 1 thì hàng dồn về vách trong — trọng tâm lệch dọc.
 */
function place(next: Random, instance: PackageInstance, vehicle: VehicleConfig, slabs: Slab[], depth: number): PackagePlacement {
  const orientation: OrientationCode = next() < 0.9 ? pick(next, instance.allowedOrientations) : pick(next, ORIENTATION_CODES)
  const size = orientDimensions(instance, orientation)
  const step = pick(next, [1, 5, 10, 20])
  const snap = (room: number, power: number) => Math.round((next() ** power * Math.max(room, 1)) / step) * step
  const spot = () => {
    let xCm = snap(vehicle.innerLengthCm - size.placedLengthCm, depth), yCm = snap(vehicle.innerWidthCm - size.placedWidthCm, 1)
    if (next() < 0.06) xCm = roundCm(between(next, -40, vehicle.innerLengthCm + 20))
    if (next() < 0.06) yCm = roundCm(between(next, -30, vehicle.innerWidthCm + 10))
    const tops = slabs
      .filter((slab) => lt(xCm, slab.xCm + slab.lengthCm) && gt(xCm + size.placedLengthCm, slab.xCm)
        && lt(yCm, slab.yCm + slab.widthCm) && gt(yCm + size.placedWidthCm, slab.yCm))
      .map((slab) => slab.topCm)
    return { xCm, yCm, topCm: Math.max(0, ...tops) }
  }
  const { xCm, yCm, topCm } = Array.from({ length: whole(next, 1, 5) }, spot).reduce((best, other) => (lt(other.topCm, best.topCm) ? other : best))
  const zCm = next() < 0.06 ? roundCm(between(next, -10, vehicle.innerHeightCm)) : roundCm(topCm + pick(next, GAPS))
  slabs.push({ xCm, yCm, topCm: roundCm(zCm + size.placedHeightCm), lengthCm: size.placedLengthCm, widthCm: size.placedWidthCm })
  const resized = next() < 0.02 ? { placedLengthCm: roundCm(size.placedLengthCm + 3) } : {}
  return {
    packageInstanceId: instance.packageInstanceId, orientation, xCm, yCm, zCm, ...size, ...resized,
    loadingOrder: 0, unloadingOrder: 0, supportRatio: 1, constraintWarnings: [],
  }
}

/** Phương án sinh ngẫu nhiên theo hạt giống: chồng lấn, lơ lửng, vượt biên, đè vật cản, quá tải, sai hướng, chắn lối dỡ… đều có. */
export function randomPlan(seed: number): ConstraintEngineInput {
  const next = mulberry32(seed)
  const vehicle = randomVehicle(next)
  const packages = Array.from({ length: whole(next, 1, 12) }, (_, index) => randomPackage(next, index))
  const slabs = vehicle.obstacles.map(({ xCm, yCm, zCm, lengthCm, widthCm, heightCm }): Slab => ({ xCm, yCm, topCm: roundCm(zCm + heightCm), lengthCm, widthCm }))
  const depth = pick(next, [1, 1, 2, 4])
  const placed = expandPackages(packages).instances
    .filter(() => next() < 0.95)
    .map((instance) => place(next, instance, vehicle, slabs, depth))
  const placements = placed.map((placement, index) => {
    const order = next() < 0.85 ? index + 1 : whole(next, 1, placed.length)
    return { ...placement, loadingOrder: order, unloadingOrder: placed.length - index }
  })
  return { vehicle, packages, placements, settings: { enforceLifo: next() < 0.5 } }
}

/** Các lần dời ngẫu nhiên của một phương án: dời gần, dời xa, xoay — kiện nào cũng có thể được chọn nhiều lần. */
export function randomMoves(seed: number, { vehicle, placements }: ConstraintEngineInput, count: number): PlacementPatch[] {
  const next = mulberry32(seed ^ 0x5bd1e995)
  if (placements.length === 0) return []
  return Array.from({ length: count }, (): PlacementPatch => {
    const { packageInstanceId, xCm, yCm, zCm, orientation } = pick(next, placements)
    const near = next() < 0.6
    return {
      packageInstanceId,
      xCm: roundCm(near ? xCm + pick(next, [-5, -1, 0, 0.1, 1, 10]) : between(next, -10, vehicle.innerLengthCm)),
      yCm: roundCm(near ? yCm + pick(next, [-5, 0, 0, 0.1, 5]) : between(next, -10, vehicle.innerWidthCm)),
      zCm: roundCm(near ? zCm + pick(next, [0, 0, 0.1, 0.2, 1]) : pick(next, [0, 0, between(next, 0, vehicle.innerHeightCm)])),
      orientation: next() < 0.8 ? orientation : pick(next, ORIENTATION_CODES),
    }
  })
}

/** Toàn bộ kết quả kiểm thành một chuỗi: đúng thứ tự, đủ tham số, số ghi tới bit cuối (`JSON.stringify` đọc lại ra đúng số cũ). */
export function evaluationText({ issues, byInstanceId, supportRatioById, loadById }: EngineEvaluation): string {
  const index = new Map(issues.map((issue, order) => [issue, order]))
  return JSON.stringify([
    issues,
    [...byInstanceId].map(([id, list]) => [id, list.map((issue) => index.get(issue))]),
    [...supportRatioById], [...loadById],
  ])
}

/** Mã băm 53 bit (cyrb53) của một chuỗi, để kết quả ghi sẵn trong test ngắn mà vẫn đổi khi một bit đổi. */
export function digest(text: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
