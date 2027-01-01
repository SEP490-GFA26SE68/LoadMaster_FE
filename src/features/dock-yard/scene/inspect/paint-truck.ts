import type { IsoSize } from '@/lib/isometric'
import type { Frame } from './paint-cargo'
import { truckSlices, TRUCK_FRAME, wallMiddle } from './truck-parts'

/** Ảnh logo cắt sát chữ, cùng tỉ lệ với ảnh xe; chỉ thu nhỏ khi thùng ngắn hoặc thấp. */
const LOGO_PX_PER_METRE = 130
const LOGO_ON_LENGTH = 0.55
const LOGO_ON_HEIGHT = 0.42

/** Vẽ ảnh xe theo lát, mép lát tròn về điểm ảnh để không lộ đường ghép. `dpr` là số điểm ảnh của một px. */
export function paintTruck(pen: CanvasRenderingContext2D, frame: Frame, image: HTMLImageElement, size: IsoSize, dpr: number) {
  const shot = image.naturalWidth / (TRUCK_FRAME.right - TRUCK_FRAME.left)
  const snap = (value: number) => Math.round(value * dpr) / dpr
  for (const { from, to } of truckSlices(size)) {
    const [left, right, top, bottom] = [snap(frame.x(to.left)), snap(frame.x(to.right)), snap(frame.y(to.top)), snap(frame.y(to.bottom))]
    if (right <= left || bottom <= top) continue
    pen.drawImage(
      image,
      (from.left - TRUCK_FRAME.left) * shot,
      (TRUCK_FRAME.top - from.top) * shot,
      (from.right - from.left) * shot,
      (from.top - from.bottom) * shot,
      left,
      top,
      right - left,
      bottom - top,
    )
  }
}

export function paintLogo(pen: CanvasRenderingContext2D, frame: Frame, image: HTMLImageElement, size: IsoSize) {
  const wide = image.naturalWidth / LOGO_PX_PER_METRE
  const tall = image.naturalHeight / LOGO_PX_PER_METRE
  const scale = Math.min(1, (size.length * LOGO_ON_LENGTH) / wide, (size.height * LOGO_ON_HEIGHT) / tall)
  const left = size.length / 2 + 0.15 - (wide * scale) / 2
  const top = wallMiddle(size) + 0.06 + (tall * scale) / 2
  pen.drawImage(image, frame.x(left), frame.y(top), wide * scale * frame.metre, tall * scale * frame.metre)
}
