import { createElement, useEffect, useReducer, useSyncExternalStore } from 'react'
import { DrivePanel } from './DrivePanel'
import { DriveStatus } from './DriveStatus'
import type { DriveLeg, DriveRun } from './drive-types'
import { driveSummaryChunk } from './summary-chunk'
import { useDriveRouteQuery, type DriveRouteSource } from './useDriveRouteQuery'

/** Bảng tổng kết, tải khi xe đã lăn bánh; chưa về (hay tải hỏng) thì `null` và lần giao xong sau hỏi lại — không làm hỏng khung đang xem. */
function useSummary(wanted: boolean, finished: boolean) {
  const [, arrived] = useReducer((count: number) => count + 1, 0)
  useEffect(() => {
    if (!wanted || driveSummaryChunk.ready()) return
    let mounted = true
    driveSummaryChunk.load().then(() => { if (mounted) arrived() }, () => undefined)
    return () => { mounted = false }
  }, [wanted, finished])
  return driveSummaryChunk.ready()
}

/** Chữ và số đặt trên khung 3D lúc chạy: bảng số của chặng đang chạy, giao xong điểm cuối thì nhường chỗ cho bảng tổng kết (chưa tải về thì bảng số của chặng cuối ở lại). */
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
  const running = useSyncExternalStore(subscribe, () => getSnapshot().status !== 'preparing')
  const Summary = useSummary(running, finished)
  const figures = { run, legs, route: useDriveRouteQuery(source, stops), estimated, mockRoute: estimated && source.kind === 'store' }
  return <>
    <DriveStatus run={run} />
    {finished && Summary ? createElement(Summary, { ...figures, stale }) : <DrivePanel {...figures} />}
  </>
}
