import { useMemo } from 'react'
import { adaptResult, type ViewerSceneModel } from '@/features/viewer3d/scene-input'
import type { Revision, Trip } from '@/lib/mock-db'
import type { PackagingKind } from '@/types/packaging-kind'

/**
 * Scene cm của phương án kho đang xếp (LM-030), dựng lại chỉ khi phương án, điểm giao hoặc bao bì của kiện đổi. Mỗi bước ghi làm đổi
 * `trip.loading` và đọc lại chuyến; nhờ structural sharing của TanStack Query, `stops`, `plan` và `packaging` giữ nguyên tham chiếu nên
 * khung 3D không dựng lại. Chỉ màn vẽ khung 3D (bước Xếp) cần truyền `packaging`.
 */
export function useSessionModel(trip: Trip, plan: Revision, packaging?: Readonly<Record<string, PackagingKind>>): ViewerSceneModel {
  const { id, stops, inputVersion } = trip
  return useMemo(() => adaptResult({ trip: { id, stops, inputVersion }, revision: plan, packaging }), [id, stops, inputVersion, plan, packaging])
}
