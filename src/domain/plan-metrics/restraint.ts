import { EPSILON, type Box } from '@/domain/geometry'
import { obstacleToBox, placementToBox, type PackagePlacement, type VehicleConfig } from '@/domain/models'
import type { LoosePackage, PlanRestraint, RestraintSituation } from './types'

/**
 * Giả định của cảnh báo ổn định. Gia tốc theo EN 12195-1: 0,8 g khi phanh, 0,5 g khi vào cua. Khe hở 15 cm và hệ số ma sát 0,3 theo
 * European Best Practices Guidelines on Cargo Securing (2014); ma sát là một số giả định cho mọi kiện.
 */
export const RESTRAINT_ASSUMPTIONS = { brakingG: 0.8, corneringG: 0.5, friction: 0.3, maxGapCm: 15 } as const

/** Hai kiện lấn nhau dưới mức này (sai số xếp) vẫn coi là kề nhau. */
const OVERLAP_SLACK_CM = 0.5

type Side = 'front' | 'left' | 'right'
type Held = { slide: boolean; tip: boolean }

/** Hai đoạn [a, a + sizeA] và [b, b + sizeB] chồng nhau thật. */
const crosses = (a: number, sizeA: number, b: number, sizeB: number) => Math.min(a + sizeA, b + sizeB) - Math.max(a, b) > EPSILON

/** Khe hở từ kiện tới vật chắn về phía `side`. */
function gapTo(box: Box, solid: Box, side: Side): number {
  if (side === 'front') return box.xCm - (solid.xCm + solid.lengthCm)
  if (side === 'left') return box.yCm - (solid.yCm + solid.widthCm)
  return solid.yCm - (box.yCm + box.widthCm)
}

/** Vật chắn có nằm trên đường kiện dồn tới không: chồng nhau ở hai trục còn lại. */
function inPath(box: Box, solid: Box, side: Side): boolean {
  if (!crosses(box.zCm, box.heightCm, solid.zCm, solid.heightCm)) return false
  return side === 'front'
    ? crosses(box.yCm, box.widthCm, solid.yCm, solid.widthCm)
    : crosses(box.xCm, box.lengthCm, solid.xCm, solid.lengthCm)
}

/** Thứ giữ kiện về một phía: vách thùng giữ cả hai; vật chắn thấp hơn giữa chiều cao kiện chỉ giữ cho khỏi trượt. */
function heldAt(box: Box, solids: readonly Box[], wallGapCm: number, side: Side): Held {
  const maxGap = RESTRAINT_ASSUMPTIONS.maxGapCm + EPSILON
  if (wallGapCm <= maxGap) return { slide: true, tip: true }
  const middle = box.zCm + box.heightCm / 2
  let slide = false
  for (const solid of solids) {
    if (solid === box) continue
    const gap = gapTo(box, solid, side)
    if (gap < -OVERLAP_SLACK_CM || gap > maxGap || !inPath(box, solid, side)) continue
    if (solid.zCm + solid.heightCm >= middle - EPSILON) return { slide: true, tip: true }
    slide = true
  }
  return { slide, tip: false }
}

/** Kiện (theo thứ tự đưa vào) dễ đổ / dễ trượt khi nào; kiện được giữ ở mọi tình huống không có trong danh sách. */
export function loosePackages(vehicle: Pick<VehicleConfig, 'innerWidthCm' | 'obstacles'>, placements: readonly PackagePlacement[]): LoosePackage[] {
  const boxes = placements.map(placementToBox)
  const solids = [...boxes, ...vehicle.obstacles.map(obstacleToBox)]
  const { brakingG, corneringG, friction } = RESTRAINT_ASSUMPTIONS
  return boxes.flatMap((box, index): LoosePackage[] => {
    const front = heldAt(box, solids, box.xCm, 'front')
    const left = heldAt(box, solids, box.yCm, 'left')
    const right = heldAt(box, solids, vehicle.innerWidthCm - (box.yCm + box.widthCm), 'right')
    const cases: readonly { when: RestraintSituation; g: number; base: number; held: Held }[] = [
      { when: 'BRAKING', g: brakingG, base: box.lengthCm, held: front },
      // Cua trái hay phải đều có thể xảy ra: chỉ coi là được giữ khi cả hai bên có chỗ chắn
      { when: 'CORNERING', g: corneringG, base: box.widthCm, held: { slide: left.slide && right.slide, tip: left.tip && right.tip } },
    ]
    const tipsWhen = cases.filter(({ g, base, held }) => g > base / box.heightCm + EPSILON && !held.tip).map(({ when }) => when)
    const slidesWhen = cases.filter(({ g, held }) => g > friction && !held.slide).map(({ when }) => when)
    if (tipsWhen.length === 0 && slidesWhen.length === 0) return []
    return [{ packageInstanceId: placements[index]!.packageInstanceId, tipsWhen, slidesWhen }]
  })
}

/** Cảnh báo ổn định của phương án: danh sách kiện, hai số đếm riêng và giả định đã dùng. Chỉ cảnh báo, không chặn gì. */
export function restraintOf(vehicle: Pick<VehicleConfig, 'innerWidthCm' | 'obstacles'>, placements: readonly PackagePlacement[]): PlanRestraint {
  const packages = loosePackages(vehicle, placements)
  return {
    looseCount: packages.length,
    tipCount: packages.filter(({ tipsWhen }) => tipsWhen.length > 0).length,
    slideCount: packages.filter(({ slidesWhen }) => slidesWhen.length > 0).length,
    packages,
    ...RESTRAINT_ASSUMPTIONS,
    frictionAssumed: true,
  }
}
