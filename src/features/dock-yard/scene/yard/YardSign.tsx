import { useFormat, useT } from '@/lib/i18n'
import { tripSubStatusLabel } from '@/lib/trip-sub-status'
import { bayProgress } from '../../dock-text'
import type { DockBay } from '../../dock-types'

/** Bảng điện tử trên cửa: giờ xuất phát, tên tuyến (tối đa hai dòng) và việc đang diễn ra. Hệ thống không có số cửa nên bảng không ghi số nào. */
export function YardSign({ bay }: { bay: DockBay }) {
  const t = useT()
  const format = useFormat()
  const progress = bayProgress(bay, t, format)
  const [sub] = bay.subs
  const line = progress?.text ?? (sub ? tripSubStatusLabel(sub, t, format) : t(`status.${bay.status}`))

  return (
    <span className="yard-sign">
      <span className="yard-sign-top">
        <span className="yard-sign-time">{bay.departureAt === null ? t('dockYard.bay.noTime') : format.time(bay.departureAt)}</span>
        <span className="yard-sign-code">{bay.code}</span>
      </span>
      <span className="yard-sign-name">{bay.name}</span>
      <span className="yard-sign-state">{line}</span>
      {progress ? (
        <span aria-hidden className="yard-sign-meter">
          <span style={{ transform: `scaleX(${progress.percent / 100})` }} />
        </span>
      ) : null}
    </span>
  )
}
