import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cargoFacts } from '@/components/cargo-facts'
import { effectiveOrientations, type OrientationRules } from '@/domain/geometry'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { findAbove, findBelow, layerOf } from './placement-relations'
import { DARK_SUBCARD, GlassValue, MUTED } from './scene-ui'

/** Ô tự chia hàng theo bề rộng chữ của chính nó rồi giãn cho kín hàng: số dài thì ô kế tiếp xuống hàng, không số nào bị cắt. */
const FACTS = 'm-0 flex flex-wrap gap-2 px-4'

/** Thông số chính của kiện, luôn thấy: kích thước, khối lượng, thứ tự xếp, thứ tự dỡ, vị trí, rồi loại hàng và bao bì khi dữ liệu có. */
export function PackageMainFacts({ placement, totalSteps, placedCount }: { placement: ScenePlacement; totalSteps: number; placedCount: number }) {
  const t = useT()
  const format = useFormat()
  const cm = format.lengthValue
  return (
    <dl className={cn(FACTS, 'py-3')}>
      <Cell label={t('viewer.selected.size')}>
        <GlassValue value={`${cm(placement.lengthCm)} × ${cm(placement.widthCm)} × ${cm(placement.heightCm)}`} unit="cm" mono />
      </Cell>
      <Cell label={t('viewer.selected.weight')}><GlassValue value={format.decimal(placement.weightKg)} unit="kg" mono /></Cell>
      <Cell label={t('viewer.operations.loadingOrder')}><GlassValue value={format.integer(placement.step)} unit={`/ ${format.integer(totalSteps)}`} /></Cell>
      {/* Spec 7.11: thứ tự dỡ riêng; phương án cũ không có `unloadingOrder` thì không hiện số */}
      <Cell label={t('viewer.operations.unloadingOrder')}>
        {placement.unloadingOrder > 0
          ? <GlassValue value={format.integer(placement.unloadingOrder)} unit={`/ ${format.integer(placedCount)}`} />
          : <GlassValue value="—" />}
      </Cell>
      <Cell label={t('viewer.selected.position')}>
        <GlassValue value={`${cm(placement.position.x)} · ${cm(placement.position.y)} · ${cm(placement.position.z)}`} unit="cm" mono />
      </Cell>
      {cargoFacts({ handlingClass: placement.handlingClass, packagingKind: placement.packaging }, t)
        .map((fact) => <Cell key={fact.key} label={fact.label}><GlassValue value={fact.value} /></Cell>)}
    </dl>
  )
}

type MoreProps = { id: string; placement: ScenePlacement; placements: readonly ScenePlacement[]; orientationRules?: OrientationRules; tripId: string }

/** Phần sau nút "Xem thêm": kiện gốc, hướng đặt, tỷ lệ đỡ đáy, lớp cùng kiện nằm dưới và nằm trên. */
export function PackageMoreFacts({ id, placement, placements, orientationRules, tripId }: MoreProps) {
  const t = useT()
  const format = useFormat()
  const layer = layerOf(placement, placements)
  const below = findBelow(placement, placements)
  const above = findAbove(placement, placements)
  return (
    <dl id={id} ref={revealOnce} className={cn(FACTS, 'pt-1 pb-3')}>
      <Cell label={t('viewer.selected.sourcePackage')}>
        <Link to={`/chuyen/${tripId}?kien=${encodeURIComponent(placement.packageId)}`}
          className="font-mono text-cyan-200 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary">
          {placement.packageId}
        </Link>
      </Cell>
      {/* Máy chủ đo phần đáy được đỡ thì số đó nằm ở "Vì sao đặt ở đây" — không lặp lại số mặc định của nguồn */}
      {placement.why?.supportRatio === undefined ? (
        <Cell label={t('viewer.plan.detail.supportRatio')}><GlassValue value={format.percent(placement.supportRatio * 100)} /></Cell>
      ) : null}
      <Cell label={t('viewer.selected.orientation')}>
        <GlassValue mono value={placement.orientation} unit={orientationRules?.keepUpright ? `· ${t('viewer.orientation.keepUpright')}` : undefined} />
        {orientationRules ? <Note>{t('viewer.orientation.allowed', { codes: format.list(effectiveOrientations(orientationRules)) })}</Note> : null}
      </Cell>
      <Cell label={t('viewer.selected.stacking')}>
        <span className="text-body-lg text-sky-text xl:text-small">
          {below ? t('viewer.selected.layerOn', { layer, id: below.id }) : t('viewer.selected.layerOnFloor', { layer })}
        </span>
        {above ? <Note>{t('viewer.selected.above', { id: above.id, weight: `${format.decimal(above.weightKg)} kg` })}</Note> : null}
      </Cell>
    </dl>
  )
}

/** Phần vừa mở nằm cuối vùng cuộn: đưa nó vào chỗ nhìn thấy. Hàm cấp module nên chỉ chạy lúc phần đó được dựng, không ở mỗi lần vẽ lại. */
function revealOnce(node: HTMLElement | null) {
  node?.scrollIntoView?.({ block: 'nearest' })
}

function Note({ children }: { children: ReactNode }) {
  return <span className={cn('mt-0.5 block text-body-lg xl:text-caption', MUTED)}>{children}</span>
}

function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-auto flex-col gap-0.5 px-3 py-2', DARK_SUBCARD, 'bg-sky-glass/70')}>
      <dt className={cn('text-body xl:text-note', MUTED)}>{label}</dt>
      <dd className="m-0 text-body-lg xl:text-body">{children}</dd>
    </div>
  )
}
