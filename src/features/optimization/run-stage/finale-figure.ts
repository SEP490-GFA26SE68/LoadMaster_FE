import type { RevisionThumbnail } from '@/components/revision-thumbnail'
import { containerShell, createProjector, fitViewBox, roofOutline, shellColors, type IsoBox, type IsoFace, type IsoSize } from '@/lib/isometric'
import { paintOrder } from './box-visibility'
import { facePaths, type FacePath } from './face-paths'

export type FinaleShell = {
  readonly viewBox: string
  /** Sàn, vách trước, vách xa: vẽ trước hàng. */
  readonly behind: readonly IsoFace[]
  /** Gờ thấp phía người nhìn: vẽ sau hàng. */
  readonly front: IsoFace | undefined
  readonly roof: string
}

/** Mỗi lượt là một phần tử chuyển động: ba thẻ chỉ có 36 chuyển động dù phương án có bao nhiêu kiện. */
const WAVES = 12
const SCALE = 21
const PAD = 12
const TOP_TINT = 0.08
/** Phép chiếu đẳng cự của `createProjector` nhìn ba trục như nhau. */
const ISO_VIEW = [1, 1, 1] as const

const frameOf = (container: IsoSize) => {
  const { viewBox, offsetX, offsetY } = fitViewBox(container, SCALE, PAD)
  return { viewBox, project: createProjector(SCALE, offsetX, offsetY) }
}

/** Thùng xe trống của một thẻ, có mặt trước hàng nên chỗ của thẻ không đổi khi hàng tới. Màu vỏ thùng đọc từ token. */
export function finaleShell(container: IsoSize): FinaleShell {
  const { viewBox, project } = frameOf(container)
  const shell = containerShell(container, project, shellColors())
  return { viewBox, behind: shell.slice(0, 3), front: shell[3], roof: roofOutline(container, project) }
}

/** Hàng của một thẻ, chia thành các lượt rơi xa trước gần sau: mọi kiện của phương án, đúng chỗ xếp. Thuần. */
export function finaleWaves({ boxes }: RevisionThumbnail): readonly (readonly IsoBox[])[] {
  const ordered = paintOrder(boxes.map((box) => ({ box })), ISO_VIEW)
  const count = Math.min(WAVES, ordered.length)
  const waves = Array.from({ length: count }, (): IsoBox[] => [])
  ordered.forEach(({ box }, index) => waves[Math.floor((index * count) / ordered.length)]?.push(box))
  return waves
}

/**
 * Hình của một lượt rơi: các mặt cùng màu vẽ chung một `<path>`, nên hàng trăm kiện chỉ có vài trăm phần tử mà không phải bỏ kiện nào.
 * Tính riêng từng lượt để màn dựng một thẻ thành nhiều lát ngắn. Thuần.
 */
export const wavePaths = (wave: readonly IsoBox[], container: IsoSize): readonly FacePath[] => facePaths(wave, frameOf(container).project, TOP_TINT)
