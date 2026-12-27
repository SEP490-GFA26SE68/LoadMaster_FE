import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { UNIT_BOX_EDGES } from '../scene/box-edges'
import { boxCenter, boxSize, type Vec3 } from '../scene/units'
import type { EditorPreview } from './preview-store'

/** Kiện thả sai chỗ trượt về chỗ cũ trong chừng này (AGENTS.md mục 8). */
export const RETURN_SLIDE_MS = 180
/** Số kiện vướng được viền nhiều nhất: hình của nhịp viền không lớn theo số kiện. */
export const FLASH_LIMIT = 8
/** Viền nở ra ngoài mặt kiện mỗi phía (m) để không lẫn vào mặt. */
const FLASH_PADDING_M = 0.004

/** Phần quãng đường còn phải trượt (1 → 0) sau `elapsedMs`: đi nhanh rồi chậm dần khi tới chỗ. */
export function returnSlideLeft(elapsedMs: number): number {
  const left = 1 - Math.min(Math.max(elapsedMs / RETURN_SLIDE_MS, 0), 1)
  return left ** 3
}

/** Lần đặt vừa bị từ chối vì vướng kiện khác; đang kéo, đặt được hay chỉ ra ngoài thùng thì không có gì để viền. */
export function rejectionOf(preview: EditorPreview | null): EditorPreview | null {
  return preview && !preview.dragging && !preview.result.valid && preview.result.blockerIds.length > 0 ? preview : null
}

/** Độ đậm của viền theo tiến độ `p` ∈ [0, 1] của nhịp: sáng lên rồi tắt; giảm chuyển động thì hiện yên hết nhịp rồi thôi. */
export function flashOpacity(p: number, reducedMotion: boolean): number {
  if (!(p >= 0 && p < 1)) return 0
  return reducedMotion ? 1 : Math.sin(Math.PI * p)
}

/** Cạnh của mọi kiện vướng, gộp một hình (một lượt vẽ dù vướng một hay tám kiện). */
export function flashEdges(placements: readonly ScenePlacement[], ids: readonly string[], innerWidthCm: number): Vec3[] {
  const wanted = new Set(ids)
  return placements.filter(({ id }) => wanted.has(id)).slice(0, FLASH_LIMIT).flatMap((placement) => {
    const center = boxCenter(placement, innerWidthCm), size = boxSize(placement)
    return UNIT_BOX_EDGES.map((corner): Vec3 => [0, 1, 2].map((axis) =>
      center[axis]! + corner[axis]! * (size[axis]! + 2 * FLASH_PADDING_M)) as Vec3)
  })
}
