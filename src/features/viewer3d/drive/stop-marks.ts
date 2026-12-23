import { clamp01, smoothstep } from '../scene/easing'
import type { DriveSpan } from './drive-types'
import { ROAD_EDGE, roadFade } from './road-geometry'

/** Biển đứng ở mép phải đường — phía xe tấp vào — và lùi sau cửa chừng này, nên không che cửa lúc dỡ hàng. */
export const MARK = { width: 1.05, height: 3.15, lateral: ROAD_EDGE.right, behindDoor: 1.6 } as const

/** Đã qua biển chừng này mét thì nó mờ dần, mờ hẳn sau khi đi thêm `GONE_M`. */
const LEAVING_M = 8, GONE_M = 10

/** Biển của một điểm còn cách trục quay của xe bao xa về phía trước (mét; âm là đã nằm phía sau). */
export const markAhead = (pivotX: number, boxLength: number, stopTravelM: number, travelM: number): number =>
  pivotX - (boxLength + MARK.behindDoor) + stopTravelM - travelM

/** Độ đục của biển: chỉ điểm đang tới (hiện dần lúc cửa khép ở điểm trước) và điểm vừa rời (mờ dần phía sau). */
export function markOpacity({ phase, stopIndex: heading, from, to }: DriveSpan, ms: number, stopIndex: number, ahead: number): number {
  if (stopIndex === heading) return roadFade(ahead) * (phase === 'shut' ? smoothstep(clamp01((ms - from) / (to - from))) : 1)
  if (stopIndex === heading - 1) return 1 - smoothstep(clamp01((-ahead - LEAVING_M) / GONE_M))
  return 0
}
