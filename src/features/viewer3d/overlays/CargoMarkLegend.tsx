import { useMemo } from 'react'
import { useT, type TFunction } from '@/lib/i18n'
import type { ScenePlacement } from '../scene-input'
import { MARK_BOX, MARK_SHAPES, platePath } from '../scene/cargo-mark-shapes'
import { CARGO_MARKS, cargoMarks, type CargoMark } from '../scene/cargo-marks'

/** Bốn dấu là loại hàng nên dùng đúng tên loại hàng; mũi tên hướng lên có câu riêng. */
const markLabel = (mark: CargoMark, t: TFunction) => (mark === 'UPRIGHT' ? t('viewer.marks.upright') : t(`common.handlingClasses.${mark}`))

/**
 * Chú giải dấu trên kiện ở hộp Hiển thị, cạnh chú giải vật cản: chỉ liệt kê dấu mà phương án đang xem có, hình vẽ từ chính các đường của
 * ảnh dấu trong khung 3D. Bậc hình nhẹ không vẽ dấu nào lên kiện (`drawn` tắt) nên chú giải chỉ nói xem loại hàng ở đâu.
 */
export function CargoMarkLegend({ placements, drawn }: { placements: readonly ScenePlacement[]; drawn: boolean }) {
  const t = useT()
  const marks = useMemo(() => {
    const present = new Set(placements.flatMap(cargoMarks))
    return CARGO_MARKS.filter((mark) => present.has(mark))
  }, [placements])
  if (marks.length === 0) return null
  return (
    <section aria-label={t('viewer.marks.title')} className="flex min-w-50 flex-col gap-1.5 rounded-lg border border-glass-dark-border bg-canvas-2/45 px-3 py-2.5">
      <span className="text-body-lg font-semibold text-sky-text xl:text-caption">{t('viewer.marks.title')}</span>
      {drawn ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {marks.map((mark) => (
            <li key={mark} className="flex items-center gap-2 text-body-lg xl:text-caption">
              <MarkFigure mark={mark} />
              <span className="flex-1">{markLabel(mark, t)}</span>
            </li>
          ))}
        </ul>
      ) : <span className="text-body-lg text-glass-dark-muted xl:text-caption">{t('viewer.marks.hiddenLow')}</span>}
    </section>
  )
}

function MarkFigure({ mark }: { mark: CargoMark }) {
  return (
    <svg aria-hidden viewBox={`0 0 ${MARK_BOX} ${MARK_BOX}`} className="size-6 flex-none xl:size-5">
      <path d={platePath(mark)} fill="var(--n-0)" />
      {MARK_SHAPES[mark].map(({ d, width }) => (width === undefined
        ? <path key={d} d={d} fill="var(--n-900)" />
        : <path key={d} d={d} fill="none" stroke="var(--n-900)" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />))}
    </svg>
  )
}
