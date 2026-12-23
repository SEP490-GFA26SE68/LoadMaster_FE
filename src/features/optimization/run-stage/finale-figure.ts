import type { RevisionThumbnail } from '@/components/revision-thumbnail'
import { boxFaces, containerShell, createProjector, fitViewBox, roofOutline, shellColors, type IsoBox, type IsoFace } from '@/lib/isometric'
import { openFaces, paintOrder } from './box-visibility'

export type FinaleFigure = {
  readonly viewBox: string
  /** Sàn, vách trước, vách xa: vẽ trước hàng. */
  readonly shell: readonly IsoFace[]
  /** Gờ thấp phía người nhìn: vẽ sau hàng. */
  readonly front: IsoFace | undefined
  readonly roof: string
  /** Các lượt rơi, xa trước gần sau; mỗi lượt là những mặt còn thấy được của một nhóm kiện liền nhau. */
  readonly waves: readonly (readonly IsoFace[])[]
}

/** Trần số mặt mỗi thẻ: ba thẻ cùng phần còn lại của hộp dưới 1.100 phần tử SVG. */
export const FINALE_MAX_FACES = 320
/** Mỗi lượt là một phần tử chuyển động: ba thẻ chỉ có 36 chuyển động dù phương án có bao nhiêu kiện. */
const WAVES = 12
const SCALE = 21
const PAD = 12
/** Phép chiếu đẳng cự của `createProjector` nhìn ba trục như nhau. */
const ISO_VIEW = [1, 1, 1] as const

/**
 * Hình của một thẻ ở cảnh kết: đúng chỗ xếp của phương án, bỏ những mặt bị kiện khác áp sát che kín (có vẽ cũng không ai thấy), chia
 * thành vài lượt rơi. Quá nhiều mặt thì bỏ kiện xa người nhìn nhất. Thuần, trừ màu vỏ thùng đọc từ token.
 */
export function finaleFigure(thumbnail: RevisionThumbnail): FinaleFigure {
  const frame = fitViewBox(thumbnail.container, SCALE, PAD)
  const project = createProjector(SCALE, frame.offsetX, frame.offsetY)
  const shell = containerShell(thumbnail.container, project, shellColors())
  const open = openFaces(thumbnail.boxes)
  const seen = thumbnail.boxes.flatMap((box, index) => {
    const faces = open[index]
    return faces && (faces.side || faces.rear || faces.top) ? [{ box, faces }] : []
  })
  const drawn = paintOrder(seen, ISO_VIEW).map(({ box, faces }) => {
    const [side, rear, top] = boxFaces(box satisfies IsoBox, project, { strokeWidth: 0.5, topTint: 0.08 })
    return [faces.side ? side : undefined, faces.rear ? rear : undefined, faces.top ? top : undefined].filter((face) => face !== undefined)
  })
  const kept = nearestFaces(drawn)
  const count = Math.min(WAVES, kept.length)
  const waves = Array.from({ length: count }, (): IsoFace[] => [])
  kept.forEach((faces, index) => waves[Math.floor((index * count) / kept.length)]?.push(...faces))
  return { viewBox: frame.viewBox, shell: shell.slice(0, 3), front: shell[3], roof: roofOutline(thumbnail.container, project), waves }
}

/** Các kiện gần người nhìn nhất mà tổng số mặt còn trong trần; giữ thứ tự vẽ. */
function nearestFaces(boxes: readonly (readonly IsoFace[])[]): readonly (readonly IsoFace[])[] {
  let faces = 0
  let first = boxes.length
  while (first > 0 && faces + (boxes[first - 1]?.length ?? 0) <= FINALE_MAX_FACES) {
    first -= 1
    faces += boxes[first]?.length ?? 0
  }
  return boxes.slice(first)
}
