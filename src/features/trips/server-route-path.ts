import type { GeoPoint } from '@/domain/routing'
import { decodeGoongPolyline } from './goong-polyline'
import type { BackendRouteLeg } from './trips-backend-api'

/**
 * Đường vẽ của tuyến máy chủ đang lưu, nối các chặng theo thứ tự đi. Chỉ vẽ khi **mọi** chặng có đường đọc được: thiếu một chặng mà vẫn
 * vẽ phần còn lại thì tuyến trông như đứt quãng, nên trả `undefined` để bản đồ nối thẳng các điểm.
 */
export function serverRoutePath(legs: readonly BackendRouteLeg[] | null | undefined): GeoPoint[] | undefined {
  const path: GeoPoint[] = []
  try {
    for (const leg of [...(legs ?? [])].sort((a, b) => a.legSequence - b.legSequence)) {
      const [first, ...rest] = leg.polyline ? decodeGoongPolyline(leg.polyline) : []
      if (first === undefined || rest.length === 0) return undefined
      const last = path.at(-1)
      // Chặng sau bắt đầu đúng chỗ chặng trước kết thúc thì không lặp lại điểm nối
      if (last?.lat !== first.lat || last.lng !== first.lng) path.push(first)
      path.push(...rest)
    }
  } catch {
    return undefined
  }
  return path.length > 1 ? path : undefined
}
