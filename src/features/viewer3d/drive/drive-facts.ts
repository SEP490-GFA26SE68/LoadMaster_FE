import { axleLoadsOf } from '@/domain/metrics'
import { restraintOf, type PlanRestraint } from '@/domain/plan-metrics'
import { cargoCenterOfMass } from '../operations/operations-model'
import { createLifoIndex, toPackagePlacement, unloadSequence } from '../operations/unloading'
import type { ScenePlacement, ViewerSceneModel } from '../scene-types'
import type { DriveLeg, DriveStop } from './drive-types'

/**
 * Số của "Chạy giả định", thuần: thứ tự dỡ từng điểm và số của từng chặng trên hàng **còn lại** trên xe. Chỉ dữ liệu trơn và phép tính
 * của domain — chạy được trong luồng phụ.
 */
export type DriveCargo = Pick<ViewerSceneModel, 'vehicle' | 'stops'> & {
  readonly placements: readonly ScenePlacement[]
  /** Số ổn định đã lưu của đúng cách xếp này; vắng thì tính tại chỗ. */
  readonly savedRestraint?: PlanRestraint
}

/**
 * Thứ tự dỡ, kiện phải dời và kiện kẹt ở từng điểm có hàng. Kiện chắn ra trước, nằm ngoài tới khi dỡ xong điểm rồi đặt lại; kiện còn
 * vướng vật khác trên đường thẳng ra cửa thì là kiện kẹt: hình mờ tại chỗ, không đi xuyên.
 */
export function driveStops({ stops, placements }: DriveCargo): readonly DriveStop[] {
  const index = createLifoIndex(placements)
  const { ordered } = unloadSequence(placements)
  const byId = new Map(placements.map((placement) => [placement.id, placement]))
  const out = new Set<string>()
  const result: DriveStop[] = []
  for (const { number, name } of [...stops].sort((a, b) => a.number - b.number)) {
    const order = ordered.filter(({ stop }) => stop === number)
    if (order.length === 0) continue
    const moved: string[] = []
    // Kiện chắn đã dời thì nằm ngoài xe suốt lượt dỡ của điểm, nên chỉ tính một lần
    const gone = new Set(out)
    for (const target of order) {
      for (const { id } of index.blockage(target, gone)?.blockers ?? []) {
        gone.add(id)
        moved.push(id)
      }
      gone.add(target.id)
    }
    const cleared = new Set([...out, ...moved])
    const isStuck = (placement: ScenePlacement) => index.corridor(placement, cleared).length > 0
    const stuckIds = moved.filter((id) => isStuck(byId.get(id)!))
    for (const target of order) {
      if (isStuck(target)) stuckIds.push(target.id)
      cleared.add(target.id)
      out.add(target.id)
    }
    result.push({ stopIndex: result.length, stopNumber: number, stopName: name, order: order.map(({ id }) => id), movedIds: moved, stuckIds })
  }
  return result
}

/** Hàng trên xe khi chạy tới điểm `stopIndex`. */
export function cargoOnLeg(placements: readonly ScenePlacement[], stops: readonly DriveStop[], stopIndex: number): readonly ScenePlacement[] {
  if (stopIndex === 0) return placements
  const delivered = new Set(stops.slice(0, stopIndex).flatMap(({ order }) => order))
  return placements.filter(({ id }) => !delivered.has(id))
}

export function legFacts(cargo: DriveCargo, stops: readonly DriveStop[], stopIndex: number): DriveLeg {
  const onBoard = cargoOnLeg(cargo.placements, stops, stopIndex)
  const centerOfMass = cargoCenterOfMass(onBoard)
  return {
    stopIndex,
    onBoard: onBoard.length,
    centerOfMass,
    axles: axleLoadsOf(cargo.vehicle, { totalKg: centerOfMass?.weightKg ?? 0, centerXCm: centerOfMass?.position.x }),
    restraint: stopIndex === 0 && cargo.savedRestraint ? cargo.savedRestraint : restraintOf(cargo.vehicle, onBoard.map(toPackagePlacement)),
  }
}
