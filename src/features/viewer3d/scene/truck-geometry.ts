import { BoxGeometry, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { SceneMaterials } from './materials'
import { addReefer } from './reefer-unit'
import { addCabDetails } from './truck-cab-details'
import { addChassisParts, partAdders } from './truck-chassis'
import { rearLamps } from './truck-lamps'
import { tintGeometry } from './tint-geometry'
import type { TruckLayout } from './truck-layout'

function merged(parts: BufferGeometry[]) {
  const geometry = mergeGeometries(parts)!
  parts.forEach((part) => part.dispose())
  return geometry
}

/**
 * Đuôi xe (cao độ theo mặt đất của hạng): tấm chắn bùn cao su sau bánh cuối kèm thanh treo, cụm đèn hậu (vỏ, đèn đỏ, xi-nhan hổ phách,
 * mắt phản quang tròn), cản sau chống luồn có dải phản quang đỏ / trắng xen kẽ ở mặt sau, khung biển số và chân đỡ cản. Thân có bửng
 * (`layout.tailgate`): cản và đèn nằm sau chỗ bửng thõng xuống, chân đỡ treo dưới đuôi khung sườn rồi chìa ra sau dưới mép bửng.
 */
function addRear(parts: BufferGeometry[], layout: TruckLayout, length: number, width: number, m: SceneMaterials) {
  const { box, cylinder } = partAdders(parts)
  const { wheelY, wheelRadius: r, groundY, rearBumperY: bumperY } = layout
  const gate = layout.tailgate !== null
  const lastAxle = layout.axles.at(-1)?.x ?? length * 0.7
  const legTop = layout.frame.y[1]
  const bumperDepth = gate ? 0.14 : 0.18, bumperX = gate ? length + 0.18 : length + 0.16
  const { housing, tail, indicator, reverse } = rearLamps(layout)
  const guardY = Math.min(-0.02, wheelY + r + 0.05)
  for (const side of [-1, 1]) {
    const z = side < 0 ? 0 : width
    const flapX = Math.min(length - 0.06, lastAxle + r * 1.3), flapZ = z - side * 0.36
    const flapTop = guardY - 0.02, flapBottom = groundY + 0.14
    if (flapTop - flapBottom <= 0.1) continue
    box([0.012, flapTop - flapBottom, 0.5], [flapX, (flapTop + flapBottom) / 2, flapZ], m.wheel)
    box([0.035, 0.035, 0.56], [flapX - 0.02, flapTop, flapZ], m.chassis)
  }
  for (const { center, width: w, height } of housing) {
    box([0.05, height, w], [...center], m.chassis)
    cylinder(0.032, 0.012, 'x', [center[0] + 0.031, center[1] - 0.13, center[2]], m.tailLight, 12)
  }
  for (const [lamps, color] of [[tail, m.tailLight], [indicator, m.marker], [reverse, m.light]] as const) {
    for (const { center, width: w, height } of lamps) box([0.012, height, w], [...center], color)
  }
  box([bumperDepth, 0.15, width - 0.3], [bumperX, bumperY, width / 2], m.metal)
  const stripes = Math.max(2, Math.round((width - 0.4) / 0.22)), stripe = (width - 0.4) / stripes
  for (let i = 0; i < stripes; i++) {
    box([0.006, 0.07, stripe * 0.92], [bumperX + bumperDepth / 2 + 0.003, bumperY, 0.2 + stripe * (i + 0.5)], i % 2 ? m.light : m.tailLight)
  }
  // Khung giữ biển số trên cản (biển là tấm riêng `LicensePlate`, chỉ khi tên xe có biển số).
  box([0.08, 0.15, 0.58], [length + 0.155, Math.min(-0.105, bumperY + 0.17), width / 2], m.chassis)
  if (legTop - bumperY <= 0.1) return
  const legX = gate ? length - 0.04 : length + 0.1, bumperFront = bumperX - bumperDepth / 2
  for (const z of [width * 0.3, width * 0.7]) {
    box([0.06, legTop - bumperY, 0.06], [legX, (legTop + bumperY) / 2, z], m.chassis)
    if (gate) box([bumperFront - legX + 0.03, 0.05, 0.06], [(legX - 0.03 + bumperFront) / 2, bumperY, z], m.chassis)
  }
}

/** Chi tiết cabin, đuôi xe, dàn lạnh và khung gầm gộp màu theo đỉnh vào một vật liệu/một draw. Không phải hình học trục thật. */
export function truckDetails(length: number, width: number, layout: TruckLayout, m: SceneMaterials) {
  const parts: BufferGeometry[] = []
  addCabDetails(parts, layout, width, m)
  addRear(parts, layout, length, width, m)
  if (layout.reefer) addReefer(parts, layout.reefer, m)
  addChassisParts(parts, layout, length, width, m)
  return merged(parts)
}

/**
 * Xe bản gọn (tier low, `vehicleDetail: 'simple'`): tấm gầm thùng, hai thanh khung sườn, cản trước và ga-lăng tối — đủ nối cabin với
 * bánh theo đúng cao độ của hạng, một draw, vài chục tam giác thay cho hàng chục nghìn của `truckDetails`.
 */
export function truckSimpleDetails(length: number, width: number, layout: TruckLayout, m: SceneMaterials) {
  const { frame, cab } = layout
  const [railTop, railBottom] = frame.y
  const bumperBottom = Math.max(layout.groundY + 0.22, layout.wheelY - layout.wheelRadius * 0.1)
  const cabW = cab.z[1] - cab.z[0]
  const parts = [
    tintGeometry(new BoxGeometry(length, 0.04, width).translate(length / 2, -0.04, width / 2), m.skirt),
    ...frame.railZ.map((z) => tintGeometry(new BoxGeometry(frame.toX - frame.fromX, railTop - railBottom, 0.1)
      .translate((frame.fromX + frame.toX) / 2, (railTop + railBottom) / 2, z), m.chassis)),
    tintGeometry(new BoxGeometry(0.16, cab.bottomY + 0.06 - bumperBottom, cabW)
      .translate(cab.frontX - 0.04, (cab.bottomY + 0.06 + bumperBottom) / 2, width / 2), m.metal),
    tintGeometry(new BoxGeometry(0.04, (cab.beltY - cab.bottomY) * 0.38, cabW * 0.6)
      .translate(cab.frontX - 0.01, cab.bottomY + (cab.beltY - cab.bottomY) * 0.46, width / 2), m.chassis),
  ]
  return merged(parts)
}
