import type { SketchPoint } from './route-map-model'

/** Khe giữa mốc xe và nhãn của nó, và khoảng nhãn chừa với mép bản đồ (px). */
export const TAG_GAP = 4
const EDGE = 4

type Box = { readonly width: number; readonly height: number }

/** `shiftX`: nhãn dời ngang bao nhiêu px so với tâm mốc. `above`: nhãn nằm trên mốc thay vì dưới. */
export type TagPlacement = { readonly shiftX: number; readonly above: boolean }

/**
 * Chỗ của nhãn dưới mốc xe để nhãn nằm trọn trong bản đồ: sát mép trái / phải thì nhãn trượt vào trong, sát mép dưới thì lật lên
 * trên mốc. Nhãn không rời mốc quá nửa bề rộng của nó, nên mốc đã bị kéo ra ngoài khung thì nhãn đi theo.
 */
export function tagPlacement(marker: SketchPoint, tag: Box, frame: Box, radius: number): TagPlacement {
  const half = tag.width / 2
  const inward = Math.max(EDGE + half - marker.x, 0) || Math.min(frame.width - EDGE - half - marker.x, 0)
  const reach = radius + TAG_GAP + tag.height + EDGE
  return {
    shiftX: Math.min(Math.max(inward, -half), half),
    above: marker.y + reach > frame.height && marker.y >= reach,
  }
}

/** Đặt nhãn của một mốc xe trên bản đồ MapLibre: ghi thẳng vào DOM mỗi lần bản đồ dời, không vẽ lại React. */
export function placeVehicleTag(element: HTMLElement, marker: SketchPoint, frame: Box) {
  const tag = element.querySelector<HTMLElement>('[data-vehicle-tag]')
  if (!tag) return
  const { shiftX, above } = tagPlacement(marker, { width: tag.offsetWidth, height: tag.offsetHeight }, frame, element.offsetHeight / 2)
  tag.style.translate = `${Math.round(shiftX)}px 0`
  tag.dataset.side = above ? 'above' : 'below'
}
