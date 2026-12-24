import { useSyncExternalStore } from 'react'
import { DrivePanel } from './DrivePanel'
import { DriveStatus } from './DriveStatus'
import { DriveSummary } from './DriveSummary'
import type { DriveLeg, DriveRun } from './drive-types'
import { useDriveRouteQuery, type DriveRouteSource } from './useDriveRouteQuery'

/** Chữ và số đặt trên khung 3D lúc chạy: bảng số của chặng đang chạy, giao xong điểm cuối thì nhường chỗ cho bảng tổng kết. */
export function DriveHud({ run, legs, source, estimated, stale }: {
  run: DriveRun
  legs: readonly (DriveLeg | null)[]
  source: DriveRouteSource
  /** Số của xe là màn tự tính (phương án máy chủ, bản đang chỉnh tay), không phải của mock. */
  estimated: boolean
  stale: boolean
}) {
  const { controls: { subscribe, getSnapshot }, stops } = run
  const finished = useSyncExternalStore(subscribe, () => getSnapshot().status === 'finished')
  const figures = { run, legs, route: useDriveRouteQuery(source, stops), estimated, mockRoute: estimated && source.kind === 'store' }
  return <>
    <DriveStatus run={run} />
    {finished ? <DriveSummary {...figures} stale={stale} /> : <DrivePanel {...figures} />}
  </>
}
