import { ArrowRight, ArrowUp } from 'lucide-react'
import type { OrientationCode } from '@/domain/geometry'
import { useT } from '@/lib/i18n'
import { OrientationFigure } from './OrientationFigure'

/**
 * Chỗ đặt của một kiện, dùng chung cho thẻ kiện cần xếp (kho mẫu, máy chủ) và hướng dẫn của màn xem phương án 3D: ba số cần khi đặt —
 * cách vách trước, cách vách trái, cao so với sàn. Nơi gọi đã format số kèm "cm" (hướng dẫn của phương án giữ đủ chữ số lẻ).
 */
export function PlacementDistances({ front, left, floor }: { front: string; left: string; floor: string }) {
  const t = useT()
  return (
    <dl className="m-0 grid grid-cols-3 gap-2 text-body-lg">
      {([['front', front], ['left', left], ['floor', floor]] as const).map(([face, value]) => (
        <div key={face} className="flex min-w-0 flex-col justify-between gap-1 rounded-lg border border-line-soft bg-surface px-3 py-2.5">
          <dt className="leading-5.5 text-ink-2">{t(`warehouse.distances.${face}`)}</dt>
          <dd className="m-0 font-mono text-h1 font-semibold break-words text-ink-strong tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

type OrientedPackage = {
  readonly orientation: OrientationCode
  readonly lengthCm: number
  readonly widthCm: number
  readonly heightCm: number
  /** Số điểm giao; `null` khi chưa biết — hình tô trung tính. */
  readonly stop: number | null
}

/** Hướng đặt: câu nói bằng lời, hình minh hoạ và nghĩa của hai mũi tên. `size` là kích thước khi đặt, đã format. */
export function PlacementOrientation({ placement, size }: { placement: OrientedPackage; size: string }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line-soft bg-surface p-4 text-body-lg">
      <p className="m-0 text-h3 font-semibold text-pretty text-ink-strong">{t(`warehouse.orientations.${placement.orientation}`)}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <OrientationFigure placement={placement} />
        <ul className="m-0 flex min-w-0 list-none flex-col gap-2 p-0 text-ink-2">
          <li className="font-mono font-medium text-ink-strong">{size}</li>
          <li className="flex items-center gap-2.5">
            <ArrowRight className="size-4 flex-none" strokeWidth={2} aria-hidden />
            {t('warehouse.figure.doorArrow')}
          </li>
          <li className="flex items-center gap-2.5">
            <ArrowUp className="size-4 flex-none text-primary" strokeWidth={2} aria-hidden />
            {t('warehouse.figure.topArrow')}
          </li>
        </ul>
      </div>
    </div>
  )
}
