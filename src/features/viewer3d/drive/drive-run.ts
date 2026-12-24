import { unloadSequence } from '../operations/unloading'
import type { ScenePlacement, ViewerSceneModel } from '../scene-types'
import { driveCargo } from './drive-cargo'
import { createDriveController } from './drive-controller'
import { driveStops } from './drive-facts'
import { createDriveSemantics } from './drive-semantics'
import { driveTimeline } from './drive-timeline'
import type { DriveRun } from './drive-types'
import { tripSags } from './suspension'

/** Dựng một lượt chạy từ phương án đang xem, kể cả bản chỉnh tay chưa duyệt. `null` khi không điểm giao nào có kiện để dỡ. */
export function createDriveRun({ model, placements, still }: {
  model: ViewerSceneModel; placements: readonly ScenePlacement[]; still: boolean
}): DriveRun | null {
  const cargo = driveCargo(model, placements)
  const stops = driveStops(cargo)
  if (stops.length === 0) return null
  const timeline = driveTimeline(stops.map(({ order, movedIds }) => ({ packages: order.length, moved: movedIds.length })))
  return {
    controls: createDriveController({ timeline, packagesAt: (stopIndex) => stops[stopIndex]?.order.length ?? 0, still }),
    cargo,
    placements,
    stops,
    sags: tripSags(model.vehicle, placements, stops),
    semantics: createDriveSemantics(placements, stops),
    suggestedOrder: !unloadSequence(placements).fromResult,
  }
}
