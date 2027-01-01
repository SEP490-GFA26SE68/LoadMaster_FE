import { AlertCircle, CheckCircle2, ChevronDown, Focus, Pencil, Pin, PinOff, TriangleAlert, X } from 'lucide-react'
import { memo, useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import type { ConstraintIssue } from '@/domain/constraints'
import type { OrientationRules } from '@/domain/geometry'
import type { LoosePackage } from '@/domain/plan-metrics'
import { formatIssue, useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { SceneStop, ScenePlacement } from '@/features/viewer3d/scene-input'
import { PlacementWhySection } from './PlacementWhySection'
import { GlassChip, MUTED, StopMark } from './scene-ui'
import { PackageMainFacts, PackageMoreFacts } from './SelectedPackageFacts'
import { StabilityLines } from './StabilityTags'

/** Ghim / bỏ ghim kiện đang chọn. `disabledReason`: luật đang chặn — nút mờ, câu đứng dưới nút (mục 5). */
export type PinAction = { readonly pending: boolean; readonly onToggle: (placement: ScenePlacement) => void; readonly disabledReason?: string }

export type SelectedPackageProps = {
  placement: ScenePlacement | undefined
  placements: readonly ScenePlacement[]
  /** Luật xoay của kiện gốc (LM-032); vắng thì chỉ hiện hướng hiện tại. */
  orientationRules?: OrientationRules
  totalSteps: number
  stops: readonly SceneStop[]
  /** Kiện dễ đổ, dễ trượt khi phanh và vào cua, theo mã kiện; vắng thì thẻ không nói gì về ổn định. */
  loose?: ReadonlyMap<string, LoosePackage>
  tripId: string
  /** Lỗi/cảnh báo ràng buộc của phương án; thẻ lọc theo kiện đang chọn (LM-049) */
  issues?: readonly ConstraintIssue[]
  /** Hộp thông tin: nút bỏ chọn */
  onClose?: () => void
  /** Thẻ nổi trên khung 3D: mã kiện là nút mở hộp thông tin ở tab Kiện (tên truy cập "Chọn kiện") */
  onPick?: () => void
  onEdit?: () => void
  /**
   * Ghim / bỏ ghim ngay ở chế độ Xem (Planner bản máy chủ: ghim lưu thẳng vào phương án, không qua chỉnh tay). Vắng thì không có nút —
   * Planner kho mẫu ghim trong chế độ Chỉnh sửa.
   */
  pin?: PinAction
  onFocus: () => void
  className?: string
}

/** Ba nút chân thẻ chia nhau một hàng ở mọi bề rộng; điện thoại hẹp bỏ biểu tượng để chữ không bị cắt. */
const ACTION = 'h-14 min-w-0 flex-auto gap-1.5 px-2 text-body-lg max-sm:[&>svg]:hidden xl:h-9 xl:text-small'

/**
 * Thẻ kiện đang chọn trên kính tối (V2.3 `.insp`): mã, tên, điểm giao, rồi thông số chính (`PackageMainFacts`). Lỗi và cảnh báo ràng buộc,
 * cảnh báo dễ đổ / dễ trượt khi phanh và vào cua, "Vì sao đặt ở đây" (khi dịch vụ tối ưu của máy chủ ghi lý do đặt) luôn thấy khi có; phần
 * còn lại nằm sau nút "Xem thêm" (`PackageMoreFacts`). Các nút của kiện ở chân thẻ, ngoài vùng cuộn. Dùng hai nơi: nổi bên phải khung 3D từ
 * 1.280 px và trong tab Kiện của hộp thông tin.
 */
export const SelectedPackagePanel = memo(function SelectedPackagePanel({ placement, onClose, onPick, className, ...props }: SelectedPackageProps) {
  const t = useT()
  return (
    <aside aria-label={t('viewer.selected.label')} className={cn('flex min-h-0 flex-col text-body-lg xl:text-body', className)}>
      {placement ? <PackageDetails placement={placement} onClose={onClose} onPick={onPick} {...props} /> : (
        <div className="flex flex-col items-start gap-3 p-4">
          <p className={MUTED}>{t('viewer.selected.empty')}</p>
          {onPick ? <Button variant="glass" size="sm" onClick={onPick}>{t('viewer.hud.selectPackage')}</Button> : null}
        </div>
      )}
    </aside>
  )
})

function PackageDetails({ placement, placements, orientationRules, totalSteps, stops, loose, tripId, issues = [], onClose, onPick, onEdit, pin, onFocus }:
  Omit<SelectedPackageProps, 'placement' | 'className'> & { placement: ScenePlacement }) {
  const format = useFormat()
  const t = useT()
  const pinReasonId = useId()
  const moreId = useId()
  // Giữ khi chọn kiện khác: người đang so kiện gốc hay hướng đặt của nhiều kiện không phải mở lại từng lần
  const [more, setMore] = useState(false)
  const stopName = stops.find((s) => s.number === placement.stop)?.name ?? ''
  const unstable = loose?.get(placement.id)
  const pinState = t(placement.pinned ? 'viewer.selected.pinned' : 'viewer.selected.notPinned')
  const ownIssues = issues.filter((issue) => issue.packageInstanceId === placement.id || issue.relatedIds?.includes(placement.id))

  return (
    <>
      <div className="flex-none border-b border-glass-dark-border px-4 pt-4 pb-3">
        <div className="flex items-start gap-2">
          {onPick ? (
            <button type="button" aria-label={t('viewer.hud.selectPackage')} onClick={onPick}
              className="-mx-1 rounded-sm px-1 font-mono text-cyan-200 hover:bg-sky-glass focus-visible:outline-2 focus-visible:outline-primary">
              {placement.id}
            </button>
          ) : <h2 className="font-mono text-cyan-200">{placement.id}</h2>}
          {placement.fragile ? <GlassChip tone="warn" size="tag"><AlertCircle strokeWidth={1.5} aria-hidden />{t('viewer.selected.fragile')}</GlassChip> : null}
          {onClose ? (
            <Button variant="skyGhost" className="-mt-2 -mr-2 ml-auto size-14 p-0 xl:size-9" aria-label={t('viewer.selected.deselect')} onClick={onClose}>
              <X strokeWidth={1.5} aria-hidden />
            </Button>
          ) : null}
        </div>
        <p className="mt-1.5 font-display text-h3 leading-snug font-[650] text-sky-text">{placement.name}</p>
        <p className="mt-1.5 flex items-center gap-2 text-glass-dark-text/85 xl:text-small">
          <StopMark stop={placement.stop} />{stopName}
        </p>
      </div>

      {/* Mép dưới mờ dần: dòng bị vùng cuộn cắt nhìn ra là còn nữa. `pb-5` để dòng cuối cuộn lên hết khỏi phần mờ */}
      <div data-package-scroll className="min-h-0 flex-1 overflow-y-auto pb-5 [mask-image:linear-gradient(to_bottom,black_calc(100%-1.25rem),transparent)]">
        <PackageMainFacts placement={placement} totalSteps={totalSteps} placedCount={placements.length} />

        <section className="flex flex-col gap-1.5 px-4 pb-3" aria-label={t('viewer.plan.detail.issues')}>
          {ownIssues.length === 0 ? (
            <span className="flex flex-wrap items-center gap-x-2 text-cyan-100 xl:text-small">
              <CheckCircle2 className="size-4.5 flex-none text-green-500" strokeWidth={1.5} aria-hidden />{t('viewer.plan.detail.noIssues')}
              <span className={MUTED}>· {pinState}</span>
            </span>
          ) : (
            <>
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {ownIssues.map((issue, index) => (
                  <li key={`${issue.code}-${index}`} className={cn('flex items-start gap-2 xl:text-small', issue.severity === 'error' ? 'text-red-200' : 'text-amber-200')}>
                    <AlertCircle className={cn('mt-0.5 size-4 flex-none', issue.severity === 'error' ? 'text-red-500' : 'text-amber-500')} strokeWidth={1.5} aria-hidden />
                    {formatIssue(issue, t, format)}
                  </li>
                ))}
              </ul>
              <span className={cn('text-body-lg xl:text-caption', MUTED)}>{pinState}</span>
            </>
          )}
        </section>

        {unstable ? (
          <section data-stability aria-label={t('planMetrics.restraint.title')} className="flex gap-2 px-4 pb-3 text-amber-200 xl:text-small">
            <TriangleAlert className="mt-0.5 size-4 flex-none" strokeWidth={1.5} aria-hidden />
            <ul className="m-0 flex list-none flex-col gap-1 p-0"><StabilityLines loose={unstable} /></ul>
          </section>
        ) : null}

        <PlacementWhySection why={placement.why} />

        <Button variant="skyGhost" className="mx-1.5 h-14 gap-1.5 px-2.5 text-body-lg xl:h-8 xl:text-small" aria-expanded={more} aria-controls={more ? moreId : undefined}
          onClick={() => setMore(!more)}>
          {t('viewer.selected.more')}
          <ChevronDown className={cn('transition-transform duration-(--dur-fast) ease-standard motion-reduce:transition-none', more && 'rotate-180')} strokeWidth={1.5} aria-hidden />
        </Button>
        {more ? <PackageMoreFacts id={moreId} placement={placement} placements={placements} orientationRules={orientationRules} tripId={tripId} /> : null}
      </div>

      <div data-package-actions className="flex flex-none flex-col gap-2 border-t border-glass-dark-border p-3">
        <div className="flex gap-2 xl:gap-1.5">
          <Button variant="glass" className={ACTION} aria-label={t('viewer.hud.focus')} title={t('viewer.hud.focus')} onClick={onFocus}>
            <Focus strokeWidth={1.5} aria-hidden />{t('viewer.hud.focusShort')}
          </Button>
          {onEdit ? (
            <Button variant="glass" className={ACTION} aria-label={t('viewer.hud.edit')} title={t('viewer.hud.edit')} onClick={onEdit}>
              <Pencil strokeWidth={1.5} aria-hidden />{t('viewer.hud.editShort')}
            </Button>
          ) : null}
          {pin ? (
            <Button variant="glass" className={ACTION} loading={pin.pending} disabled={pin.disabledReason !== undefined}
              aria-describedby={pin.disabledReason !== undefined ? pinReasonId : undefined} onClick={() => pin.onToggle(placement)}>
              {pin.pending ? null : placement.pinned ? <PinOff strokeWidth={1.5} aria-hidden /> : <Pin strokeWidth={1.5} aria-hidden />}
              {t(placement.pinned ? 'viewer.editor.unpin' : 'viewer.editor.pin')}
            </Button>
          ) : null}
        </div>
        {pin?.disabledReason !== undefined ? (
          <p id={pinReasonId} className={cn('m-0 text-body-lg xl:text-caption', MUTED)}>{pin.disabledReason}</p>
        ) : null}
      </div>
    </>
  )
}
