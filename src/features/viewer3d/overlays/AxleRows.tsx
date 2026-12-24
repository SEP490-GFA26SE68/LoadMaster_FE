import type { ReactNode } from 'react'
import { gt } from '@/domain/geometry'
import type { AxleGroup, AxleGroupLoad, AxleLoads } from '@/domain/metrics'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export const AXLE_GROUPS: readonly AxleGroup[] = ['front', 'rear']

type AxleGap = Extract<AxleLoads, { status: 'unavailable' }>['reason']

/** Tải của một nhóm trục so với giới hạn. Vượt giới hạn có chữ, không chỉ màu. `children` xuống hàng riêng dưới số. */
export function AxleGroupRow({ group, load: { loadKg, limitKg }, children }: { group: AxleGroup; load: AxleGroupLoad; children?: ReactNode }) {
  const t = useT()
  const format = useFormat()
  const over = limitKg !== undefined && gt(loadKg, limitKg)
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <dt className="text-glass-dark-muted">{t(`viewer.axles.groups.${group}`)}</dt>
      <dd className={cn('m-0 flex flex-col items-end text-right', over ? 'text-amber-200' : 'text-sky-text')}>
        <span className="font-mono tabular-nums">
          {limitKg === undefined
            ? t('viewer.axles.loadNoLimit', { load: format.weight(loadKg) })
            : t('viewer.axles.loadOfLimit', { load: format.weight(loadKg), limit: format.weight(limitKg) })}
        </span>
        {over ? <span className="font-semibold">{t('viewer.axles.over', { over: format.weight(loadKg - limitKg) })}</span> : null}
      </dd>
      {children}
    </div>
  )
}

/** Xe không đủ dữ liệu trục: nói chưa kiểm tải trục và vì sao, không có số nào. */
export function AxleNotChecked({ reason }: { reason: AxleGap }) {
  const t = useT()
  return <p data-axle-not-checked className="text-body-lg text-glass-dark-muted xl:text-caption">
    <b className="font-semibold text-sky-text">{t('planMetrics.axleNotChecked')}.</b> {t(`viewer.axles.unavailable.${reason}`)}
  </p>
}
