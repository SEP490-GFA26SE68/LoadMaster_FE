import { StopChip } from '@/components/StopChip'
import { useLocale, useT } from '@/lib/i18n'
import { PlacementDistances, PlacementOrientation } from './PlacementPosition'
import { orientationOfRotation, positionGuide, type GuideFace } from './warehouse-position-guide'
import type { ServerCargoBox, ServerPlacement } from './warehouse-dto'

/** Ba khoảng còn lại: ba khoảng cần khi đặt đã là số lớn ở trên. */
const OTHER_FACES = ['rear', 'right', 'roof'] as const satisfies readonly GuideFace[]

/**
 * Hướng dẫn đặt kiện đang xem trên phương án 3D: ba khoảng cách cần khi đặt và hình hướng đặt thấy ngay; toạ độ, trục và các khoảng còn lại
 * nằm trong phần gập "Chi tiết kỹ thuật". Khoảng cách âm giữ nguyên, thiếu dữ liệu thì chỉ cảnh báo — không số thay thế.
 */
export function ServerPositionGuide({ box, placement }: { box: ServerCargoBox | null; placement: ServerPlacement }) {
  const t = useT()
  const { locale } = useLocale()
  // Guide measurements must not disappear into the app-wide one-decimal display rounding.
  const numbers = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { maximumSignificantDigits: 15 })
  const result = positionGuide(box, placement)
  const { distances, axes } = result
  const cm = (n: number) => Number.isFinite(n) ? numbers.format(n) : t('serverWarehouse.unknown')
  const size = t('serverWarehouse.session.sizeValue', { length: cm(placement.lengthCm), width: cm(placement.widthCm), height: cm(placement.heightCm) })
  const orientation = orientationOfRotation(placement.rotation)
  const drawable = [placement.lengthCm, placement.widthCm, placement.heightCm].every((edge) => Number.isFinite(edge) && edge > 0)
  const oriented = orientation !== null && drawable
  return <section aria-label={t('serverWarehouse.guide.positionTitle')} className="flex flex-col gap-3 rounded-lg border border-border bg-bg p-4">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h2 className="m-0 font-mono text-[22px] leading-7 font-semibold break-all text-ink-strong">{placement.packageCode ?? placement.name}</h2>
      <span className="text-ink-2">{t('serverWarehouse.session.stepLabel', { step: placement.sequence })}</span>
      {placement.stopSequence === null ? null :
        <StopChip stop={placement.stopSequence} label={placement.stopName ?? t('serverWarehouse.session.stop')} />}
    </div>
    {result.issue !== null ? <p role="alert" className="m-0 font-medium text-badge-warning-fg">{t(`serverWarehouse.guide.geometry.${result.issue}`)}</p> : null}
    {distances === null ? null : <PlacementDistances front={`${cm(distances.front)} cm`} left={`${cm(distances.left)} cm`} floor={`${cm(distances.floor)} cm`} />}
    {orientation === null ? <p role="alert" className="m-0 font-medium text-badge-warning-fg">{t('serverWarehouse.guide.rotationUnknown')}</p> : null}
    {oriented ? <PlacementOrientation placement={{ ...placement, orientation, stop: placement.stopSequence }} size={size} /> : null}
    <details className="rounded-lg border border-line-soft">
      <summary className="flex min-h-14 cursor-pointer items-center px-4 font-semibold text-primary">{t('serverWarehouse.guide.technical')}</summary>
      <div className="flex flex-col gap-3 px-4 pb-4">
        <dl className="m-0 grid grid-cols-2 gap-3">
          <Fact label={t('serverWarehouse.session.position')} value={t('serverWarehouse.session.positionValue', { x: cm(placement.x), y: cm(placement.y), z: cm(placement.z) })} />
          {oriented ? null : <Fact label={t('serverWarehouse.session.size')} value={size} />}
          {distances === null ? null : OTHER_FACES.map((face) => <Fact key={face} label={t(`serverWarehouse.guide.faces.${face}`)} value={`${cm(distances[face])} cm`} />)}
        </dl>
        <p className="m-0 text-ink-2">{t('serverWarehouse.guide.origin')}</p>
        {axes === null ? null : <ul aria-label={t('serverWarehouse.guide.orientation')} className="m-0 list-disc pl-5">
          {axes.map((edge, i) => <li key={edge}>{t('serverWarehouse.guide.edgeAlongAxis', {
            edge: t(`serverWarehouse.guide.edges.${edge}`),
            axis: t(`serverWarehouse.guide.axes.${(['X', 'Y', 'Z'] as const)[i]!}`),
          })}</li>)}
        </ul>}
        <p className="m-0 text-ink-2">{t('serverWarehouse.guide.noLabelGuess')}</p>
      </div>
    </details>
  </section>
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-ink-3">{label}</dt><dd className="m-0 break-words font-mono font-medium tabular-nums text-ink-strong">{value}</dd></div>
}
