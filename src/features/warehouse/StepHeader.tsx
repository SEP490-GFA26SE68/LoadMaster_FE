import { PageHero } from '@/components/PageHero'
import { Badge } from '@/components/ui/Badge'
import { useFormat, useT } from '@/lib/i18n'

/** Tiêu đề và tiến độ phiên soạn/xếp trong AppShell. Ngôn ngữ, tài khoản và trợ lý dùng thanh chung.
 * Quay lại danh sách không kết thúc phiên hoặc thay đổi tiến độ; số liệu vẫn đọc từ phiên hiện tại. */
export function StepHeader({ step, totalSteps, recorded, tripId, code, label, progressLabel, mock = false }: {
  step: number
  totalSteps: number
  /** Kiện đã xong ở bước này: đã soạn, hoặc đã có kết quả xếp (đã xếp, hay hỏng bị bỏ lại). */
  recorded: number
  tripId: string
  /** Mã chuyến hiện ở thanh khi khác mã trên URL (bản máy chủ: URL mang mã số). */
  code?: string
  /** Chữ trước số; mặc định "Bước". */
  label?: string
  /** Tên của thanh tiến độ; mặc định "Tiến độ xếp hàng". */
  progressLabel?: string
  /** Phương án do bộ tối ưu mô phỏng tính (Spec, nhãn không dịch). */
  mock?: boolean
}) {
  const t = useT()
  const format = useFormat()
  const percent = totalSteps === 0 ? 100 : Math.round((recorded / totalSteps) * 100)

  return (
    <PageHero title={t('warehouse.header.trip')} badge={mock ? <Badge shape="tag" tone="mock" className="h-8 bg-badge-warning-bg px-3 text-body-lg">MOCK RESULT</Badge> : undefined} meta={<span className="text-body-lg">{code ?? tripId}</span>} back={{ to: '/kho', label: t('warehouse.header.exit'), touch: true }}>
      <div className="flex min-w-0 flex-1 flex-col gap-2 px-5">
        <div className="flex items-baseline justify-between gap-4">
          <span className="font-display text-h1 leading-7 font-bold tabular-nums text-sky-text font-stretch-112%">
            {label ?? t('warehouse.header.step')} <span>{format.integer(Math.min(step, totalSteps))}</span>{' '}
            <span className="text-h2 font-medium text-sky-text-3">/ {format.integer(totalSteps)}</span>
          </span>
          <span className="font-display text-body-lg font-[650] tabular-nums text-cyan-200">{format.integer(percent)}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={progressLabel ?? t('warehouse.header.progress')}
          className="h-2.5 overflow-hidden rounded-full border border-sky-solid-border bg-sky-solid"
        >
          <div
            className="h-full rounded-full bg-(image:--meter-fill) transition-[width] duration-(--dur-md) ease-decelerate"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    </PageHero>
  )
}
