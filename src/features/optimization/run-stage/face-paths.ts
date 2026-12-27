import { boxFacePoints, boxFills, type IsoBounds, type IsoBox, type IsoBoxFacePoints, type Projector } from '@/lib/isometric'
import { openFaces } from './box-visibility'

/** Các mặt cùng màu vẽ chung một phần tử `<path>`. */
export type FacePath = { readonly fill: string; readonly d: string }

/**
 * Ba quãng của một mặt theo x − y, y − z, x − z (mét). Đi dọc hướng nhìn đẳng cự thì ba hiệu này không đổi, và mọi cạnh của ba mặt
 * chiếu thành đường có một hiệu không đổi, nên hai mặt đè lên nhau trên hình đúng khi cả ba quãng giao nhau.
 */
type Spans = readonly [number, number, number, number, number, number]
type Side = keyof IsoBoxFacePoints

/** Hai mặt chung cạnh thì không tính là đè lên nhau. */
const EDGE = 1e-3
const SIDES: readonly { readonly side: Side; readonly face: 'side' | 'rear' | 'top' }[] = [
  { side: 'left', face: 'side' },
  { side: 'right', face: 'rear' },
  { side: 'top', face: 'top' },
]

/**
 * Hàng của một lượt rơi thành ít `<path>` mà hình không đổi. `boxes` đã theo thứ tự vẽ (xa trước gần sau). Mặt bị kiện áp sát **trong
 * cùng lượt** che kín thì bỏ: lượt sau chưa tới thì mọi mặt đang lộ vẫn có đủ. Mỗi mặt vào đường vẽ cùng màu đầu tiên đứng sau mọi mặt
 * nó đè lên, nên thứ tự che khuất và nét viền giữ như khi vẽ riêng từng mặt. Thuần.
 */
export function facePaths(boxes: readonly IsoBox[], project: Projector, topTint: number): FacePath[] {
  const open = openFaces(boxes)
  const fillsOf = new Map([...new Set(boxes.map(({ color }) => color))].map((color) => [color, boxFills(color, topTint)]))
  const placed: { readonly spans: Spans; readonly path: number }[] = []
  const paths: { readonly fill: string; d: string }[] = []
  boxes.forEach((box, index) => {
    const points = boxFacePoints(box, project)
    for (const { side, face } of SIDES) {
      if (!open[index]?.[face]) continue
      const spans = spansOf(box, side)
      const fill = fillsOf.get(box.color)?.[side] ?? box.color
      let path = 0
      for (const other of placed) if (other.path >= path && overlaps(other.spans, spans)) path = other.path + 1
      while (path < paths.length && paths[path]?.fill !== fill) path += 1
      const target = (paths[path] ??= { fill, d: '' })
      target.d += `M${points[side]}Z`
      placed.push({ spans, path })
    }
  })
  return paths
}

function spansOf(box: IsoBounds, side: Side): Spans {
  const [x1, y1, z1] = [box.x + box.length, box.y + box.width, box.z + box.height]
  const [x0, y0, z0] = [side === 'right' ? x1 : box.x, side === 'left' ? y1 : box.y, side === 'top' ? z1 : box.z]
  return [x0 - y1, x1 - y0, y0 - z1, y1 - z0, x0 - z1, x1 - z0]
}

const overlaps = (a: Spans, b: Spans) =>
  a[0] < b[1] - EDGE && b[0] < a[1] - EDGE && a[2] < b[3] - EDGE && b[2] < a[3] - EDGE && a[4] < b[5] - EDGE && b[4] < a[5] - EDGE
