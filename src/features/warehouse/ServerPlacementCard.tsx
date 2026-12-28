import { useId, type ReactNode } from 'react'
import { cargoFacts } from '@/components/cargo-facts'
import { Badge } from '@/components/ui/Badge'
import { StopDot } from '@/components/StopChip'
import { PackageListPager, usePageSlice } from '@/components/PackageListPager'
import { useFormat, useT } from '@/lib/i18n'
import { ownPackageName } from '@/lib/package-name'
import { cn } from '@/lib/utils'
import { PlacementDistances, PlacementOrientation } from './PlacementPosition'
import { orientationOfRotation } from './warehouse-position-guide'
import type { ServerLoadingRow } from './server-loading'
import type { ServerPlacement } from './warehouse-server-api'

/**
 * Thẻ kiện cần xếp của phiên bản máy chủ: mã in trên nhãn là chữ lớn nhất (thứ công nhân tìm trên kiện), "Bước n / tổng" là dòng phụ; chỗ đặt
 * nói bằng ba khoảng cách kèm hình hướng đặt, cùng khối với kho mẫu (`PlacementPosition`); khối lượng, loại hàng, bao bì chỉ khi máy chủ trả.
 * Không in mã nội bộ hay toạ độ thô. Khung 3D (khi máy chủ trả lòng thùng) nằm dưới thẻ. Nút của bước truyền làm `children`.
 */
export function ServerPlacementCard({ placement, step, total, children }: {
  placement: ServerPlacement
  step: number
  total: number
  children: ReactNode
}) {
  const t = useT()
  const format = useFormat()
  const cm = (value: number) => format.lengthValue(value)
  const code = placement.packageCode || placement.barcode
  const orientation = orientationOfRotation(placement.rotation)
  const size = t('serverWarehouse.session.sizeValue', { length: cm(placement.lengthCm), width: cm(placement.widthCm), height: cm(placement.heightCm) })
  return (
    <section aria-label={t('serverWarehouse.session.current', { step, total })} className="flex flex-col gap-4 rounded-lg border border-border bg-bg p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium text-ink-3">{t('serverWarehouse.session.stepOfTotal', { step, total })}</span>
          {code ? (
            <h2 className="m-0 font-mono text-[32px] leading-10 font-semibold tracking-[-0.02em] break-all text-ink-strong">{code}</h2>
          ) : (
            <h2 className="m-0 text-h1 font-semibold text-ink-strong">{t('serverWarehouse.session.noLabelCode')}</h2>
          )}
          <span className="text-ink-2">{ownPackageName(code, placement.name)}</span>
        </div>
        {placement.stopSequence === null ? null : (
          <span className="inline-flex min-h-10 min-w-0 items-center gap-2 rounded-md border border-line-soft bg-surface py-1 pr-3 pl-1.5 font-semibold text-ink-strong">
            <StopDot stop={placement.stopSequence} />
            <span className="min-w-0 text-pretty">{placement.stopName ? `${placement.stopSequence} · ${placement.stopName}` : t('serverWarehouse.session.stop')}</span>
          </span>
        )}
      </div>
      <PlacementDistances front={format.length(placement.x)} left={format.length(placement.y)} floor={format.length(placement.z)} />
      {orientation === null ? (
        <p className="m-0 text-ink-2">{t('serverWarehouse.guide.rotationUnknown')}</p>
      ) : (
        <PlacementOrientation placement={{ ...placement, orientation, stop: placement.stopSequence }} size={size} />
      )}
      <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {orientation === null ? <Fact label={t('serverWarehouse.session.size')} mono>{size}</Fact> : null}
        {placement.weightKg === null ? null : <Fact label={t('serverWarehouse.session.weight')} mono>{format.weight(placement.weightKg)}</Fact>}
        {placement.barcode && placement.barcode !== code ? <Fact label={t('serverWarehouse.session.barcode')} mono>{placement.barcode}</Fact> : null}
        {cargoFacts(placement, t).map((fact) => <Fact key={fact.key} label={fact.label}>{fact.value}</Fact>)}
      </dl>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  )
}

/**
 * Thứ tự xếp của phiên. Chỉ kiện cần để ý mang chip (hỏng, xác nhận tay chờ duyệt); kiện đã có kết quả và kiện đang xếp nói bằng chữ thường, kiện
 * chưa tới lượt không ghi gì.
 */
export function ServerPlacementList({ rows }: { rows: readonly ServerLoadingRow[] }) {
  const t = useT()
  const id = useId()
  const slice = usePageSlice(rows, { keyOf: (row) => row.placement.id, stateOf: (row) => row.state })
  if (rows.length === 0) return null
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-lg border border-border bg-bg p-5 shadow-card">
      <h2 id={id} className="m-0 font-display text-h3 font-bold text-ink-strong">{t('serverWarehouse.session.list')}</h2>
      <ol aria-labelledby={id} className="m-0 flex list-none flex-col p-0">
        {slice.items.map(({ placement, state, manualPending }, index) => (
          <li
            key={placement.id}
            aria-current={state === 'current' ? 'step' : undefined}
            className={cn('flex min-h-14 items-center gap-3 border-b border-line-soft py-2 last:border-b-0', state === 'current' && 'font-semibold')}
          >
            <span className="w-16 flex-none font-mono text-ink-3 tabular-nums">{t('serverWarehouse.session.stepLabel', { step: slice.from + index })}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="line-clamp-2 text-ink-1">{placement.name}</span>
              {manualPending ? <Badge tone="warning" className="h-auto min-h-6.5 self-start text-body-lg whitespace-normal">{t('serverWarehouse.session.manualPending')}</Badge> : null}
            </span>
            {state === 'pending' ? null : state === 'damaged' ? (
              <Badge tone="danger" className="flex-none text-body-lg">{t('serverWarehouse.session.outcomes.damaged')}</Badge>
            ) : (
              <span className="flex-none text-ink-2">{t(`serverWarehouse.session.outcomes.${state}`)}</span>
            )}
          </li>
        ))}
      </ol>
      <PackageListPager slice={slice} onPage={slice.setPage} />
    </section>
  )
}

function Fact({ label, mono = false, children }: { label: string; mono?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-ink-3">{label}</dt>
      <dd className={cn('m-0 font-medium break-words text-ink-strong', mono && 'font-mono tabular-nums')}>{children}</dd>
    </div>
  )
}
