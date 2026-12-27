import { memo, useMemo } from 'react'
import type { VehicleConfig } from '@/domain/models'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { SmokePuffs } from '../scene/SmokePuffs'
import type { SmokeSource } from '../scene/smoke'
import { truckLayout } from '../scene/truck-layout'
import { toScene } from '../scene/units'
import { createDriveSmoke, DRIVE_SMOKE_COUNT } from './drive-smoke'
import type { DriveStage } from './drive-stage'
import type { DriveRun } from './drive-types'

const NEVER = () => false
const AT_REST = () => 0

/**
 * Khói ống xả mỗi lần xe rời chỗ, đứng ngoài thân xe để ở lại trên đường. Chế độ đã đóng thì mesh ẩn nhưng ở lại, như mặt đường: lần mở sau
 * không dịch shader lần nữa.
 */
export const DriveSmoke = memo(function DriveSmoke({ run, stage, vehicle, bodyStyle }: {
  run: DriveRun | null; stage: DriveStage; vehicle: VehicleConfig; bodyStyle: VehicleBodyStyle | undefined
}) {
  const source = useMemo((): SmokeSource => {
    if (!run) return { count: DRIVE_SMOKE_COUNT, time: AT_REST, active: NEVER, write: NEVER }
    const { exhaust } = truckLayout(vehicle, bodyStyle)
    const smoke = createDriveSmoke(run.controls.timeline, exhaust, exhaust[2] < toScene(vehicle.innerWidthCm) / 2 ? -1 : 1)
    return {
      count: DRIVE_SMOKE_COUNT, time: () => run.controls.time(), active: smoke.active,
      write: (out, index, ms) => smoke.write(out, index, ms, stage.place.travelM),
    }
  }, [run, stage, vehicle, bodyStyle])
  return <SmokePuffs name="drive-exhaust-smoke" source={source} />
})
