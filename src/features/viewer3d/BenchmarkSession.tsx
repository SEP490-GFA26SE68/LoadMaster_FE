import { useMemo } from 'react'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { withBenchmarkObstacles } from './benchmark-obstacles.mock'
import type { BenchmarkCount, BenchmarkObstacleCount, BenchmarkStopCount } from './benchmark-url'
import { createBenchmarkInput } from './benchmark.mock'
import { adaptResult } from './scene-input'
import { ViewerSession } from './ViewerSession'

export type BenchmarkSessionProps = {
  count: BenchmarkCount
  obstacles: BenchmarkObstacleCount
  stops?: BenchmarkStopCount
  body?: VehicleBodyStyle
}

/**
 * `?debug&packages=N[&obstacles=0|1|20][&stops=1|4|8][&body=TRUCK_…]`: fixture renderer, không đọc kho; `stops` thêm vùng theo điểm
 * giao (FE-5b-07), `body` vẽ xe với kiểu thân xe tải đó.
 */
export function BenchmarkSession({ count, obstacles, stops, body }: BenchmarkSessionProps) {
  const model = useMemo(() => {
    const input = withBenchmarkObstacles(createBenchmarkInput(count, stops), obstacles)
    return adaptResult({ trip: input.trip, revision: input, packaging: input.packaging })
  }, [count, obstacles, stops])
  return <ViewerSession key={`${model.tripId}:${obstacles}`} model={model} vehicleBodyStyle={body} autoPlay={false} />
}
