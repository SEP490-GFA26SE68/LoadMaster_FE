import { boxFacePoints, createProjector, fitViewBox } from '@/lib/isometric'
import type { HandlingClass } from '@/domain/models'
import { cn } from '@/lib/utils'

/** Cạnh của ô hình, px. */
const BOX = 32
const PAD = 1

/** Màu thùng theo loại hàng, cùng nghĩa với nhãn loại hàng: hàng lạnh xanh lam, nguy hiểm đỏ, còn lại cyan của app. */
type Look = { left: string; right: string; top: string; tape: string; line: string }
const PLAIN: Look = { left: 'fill-cyan-300', right: 'fill-cyan-200', top: 'fill-cyan-50', tape: 'fill-cyan-500', line: 'stroke-cyan-700' }
const LOOK: Partial<Record<HandlingClass, Look>> = {
  REFRIGERATED: { left: 'fill-azure-500', right: 'fill-azure-200', top: 'fill-azure-50', tape: 'fill-azure-700', line: 'stroke-azure-700' },
  HAZARDOUS: { left: 'fill-red-500', right: 'fill-red-200', top: 'fill-red-50', tape: 'fill-red-700', line: 'stroke-red-700' },
}

/**
 * Hình thùng hàng của một dòng kiện, vẽ đẳng cự đúng tỉ lệ dài × rộng × cao của chính kiện đó: thùng dẹt, thùng cao, thùng dài nhận ra
 * ngay không phải đọc số. Trang trí (`aria-hidden`): kích thước và loại hàng vẫn có chữ trong bảng. Thiếu kích thước thì chừa trống chỗ.
 */
export function PackageGlyph({ lengthCm, widthCm, heightCm, handlingClass, className }: {
  lengthCm: number
  widthCm: number
  heightCm: number
  handlingClass?: HandlingClass | null
  className?: string
}) {
  const slot = cn('grid size-8 flex-none place-items-center', className)
  if (!(lengthCm > 0 && widthCm > 0 && heightCm > 0)) return <span aria-hidden className={slot} />

  const size = { length: lengthCm, width: widthCm, height: heightCm }
  const raw = fitViewBox(size, 1)
  const scale = (BOX - PAD * 2) / Math.max(raw.width, raw.height)
  const view = fitViewBox(size, scale, PAD)
  const project = createProjector(scale, view.offsetX, view.offsetY)
  const faces = boxFacePoints({ x: 0, y: 0, z: 0, ...size }, project)
  const look = (handlingClass && LOOK[handlingClass]) || PLAIN
  // Băng dính dọc giữa nóc, gập xuống mặt phải một đoạn
  const from = widthCm * 0.42
  const to = widthCm * 0.58
  const fold = heightCm * 0.7
  const top = [project(0, from, heightCm), project(lengthCm, from, heightCm), project(lengthCm, to, heightCm), project(0, to, heightCm)]
  const side = [project(lengthCm, from, heightCm), project(lengthCm, to, heightCm), project(lengthCm, to, fold), project(lengthCm, from, fold)]

  return (
    <span aria-hidden className={slot}>
      <svg width={view.width} height={view.height} viewBox={view.viewBox} className={look.line} strokeWidth={0.7} strokeLinejoin="round">
        <polygon points={faces.left} className={look.left} />
        <polygon points={faces.right} className={look.right} />
        <polygon points={faces.top} className={look.top} />
        <polygon points={top.join(' ')} className={look.tape} stroke="none" />
        <polygon points={side.join(' ')} className={look.tape} stroke="none" />
      </svg>
    </span>
  )
}
