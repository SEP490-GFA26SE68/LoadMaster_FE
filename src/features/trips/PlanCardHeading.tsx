import type { ReactNode } from 'react'
import type { PlanObjective } from '@/domain/models'
import { useT } from '@/lib/i18n'

/**
 * Đầu thẻ một phương án ở So sánh theo lần chạy (kho mẫu và máy chủ): nhãn A · B · C, tên phương án (Gọn nhất · Gom theo điểm giao · Vững
 * nhất) kèm câu nói nó ưu tiên gì, rồi các nhãn trạng thái. Phương án cũ của máy chủ không có tên thì chỉ còn "Phương án A".
 */
export function PlanCardHeading({ label, objective, children }: { label: string; objective: PlanObjective | null; children?: ReactNode }) {
  const t = useT()
  return (
    <header className="flex flex-col gap-2.5">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid h-9 min-w-9 flex-none place-items-center rounded-md bg-n-100 px-1.5 font-display text-h2 leading-none font-bold text-ink-strong">{label}</span>
        <div className="flex min-w-0 flex-col gap-0.5 self-center">
          <h2 className="font-display text-h3 leading-5.5 font-[650] text-ink-strong font-stretch-106%">
            {objective ? <><span className="sr-only">{t('serverPlans.plans.candidate', { label })}:</span>{' '}{t(`runs.objectives.${objective}`)}</> : t('serverPlans.plans.candidate', { label })}
          </h2>
          {objective ? <p className="text-small text-pretty text-ink-3">{t(`optimization.objectiveHints.${objective}`)}</p> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 empty:hidden">{children}</div>
    </header>
  )
}
