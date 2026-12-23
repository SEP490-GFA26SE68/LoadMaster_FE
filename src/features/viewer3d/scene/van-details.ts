import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import { addGlassFrames } from './van-glass'
import { addInterior } from './van-interior'
import { addHeadlamps } from './van-lamps'
import { mergedFlat } from './van-mesh'
import { addRearBumper, addTailLamps } from './van-rear'
import { vanSurface } from './van-surface'
import { addFace } from './van-face'
import { addSides, addSills } from './van-side'
import { addFloorPan, addUnderbody } from './van-underbody'

export { VAN_BUMPER_OUT } from './van-rear'

/**
 * Chi tiết của van (AGENTS mục 7), gộp màu theo đỉnh vào **một** draw như `truckDetails`: mặt mũi và nẹp cản, đèn pha, viền kính, trong cabin, nẹp sàn và viền vòm bánh, khe
 * cửa, cửa lùa, gương, đuôi (cản bo góc, đèn hậu ôm trụ D) và gầm. Vỏ sơn, kính, vỏ mờ quanh lòng thùng nằm ở `van-skin.ts`,
 * `van-glass.ts`, `van-ghost.ts`.
 *
 * Mọi khối ngoài lòng thùng: dưới sàn (y < 0), ngoài vách (z < 0, z > W), trước vách trước (x < 0) hoặc sau cửa (x > L).
 */
export function vanDetails(length: number, width: number, height: number, layout: TruckLayout, m: SceneMaterials) {
  const surface = vanSurface(layout.van!, width, height)
  const parts: BufferGeometry[] = []
  addFace(parts, surface, m, true)
  addHeadlamps(parts, surface, m, true)
  addGlassFrames(parts, surface, m)
  addInterior(parts, surface, m)
  addSills(parts, surface, length, m, true)
  addSides(parts, surface, length, m)
  addRearBumper(parts, surface, length, m, true)
  addTailLamps(parts, surface, length, m, true)
  addFloorPan(parts, surface, length, m)
  addUnderbody(parts, surface, layout, length, m)
  return mergedFlat(parts)
}

/** Bản gọn (tier low): vẫn đúng dáng — mặt mũi, nẹp, viền vòm, cản, đèn hậu, tấm sàn — vài trăm tam giác. */
export function vanSimpleDetails(length: number, width: number, layout: TruckLayout, m: SceneMaterials) {
  const van = layout.van!
  const surface = vanSurface(van, width, van.roofY - van.roof)
  const parts: BufferGeometry[] = []
  addFace(parts, surface, m, false)
  addHeadlamps(parts, surface, m, false)
  addSills(parts, surface, length, m, false)
  addRearBumper(parts, surface, length, m, false)
  addTailLamps(parts, surface, length, m, false)
  addFloorPan(parts, surface, length, m)
  return mergedFlat(parts)
}
