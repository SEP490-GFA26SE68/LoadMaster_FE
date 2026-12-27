import { Box, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { PlanMetricsTable, type PlanMetricsColumn } from '@/components/plan-metrics/PlanMetricsTable'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { plannerPath } from '@/lib/planner-path'
import { defaultRevisionId, runGroups, type RevisionCardModel } from './revision-comparison'
import { useRevisionNames } from './revision-names'
import { RevisionPicker } from './RevisionPicker'
import { RevisionSettings } from './RevisionSettings'

/**
 * So sánh mọi phương án đã lưu của chuyến (LM-051, D-37): chọn một bản và mở nó trong 3D — nút primary duy nhất của màn —, bảng chỉ số chung
 * của các phương án, rồi thiết lập đã chạy trong phần gập. Bản duyệt giữ nguyên chỗ xếp của phương án gốc thì mọi chỉ số trùng phương án gốc,
 * nên không có cột lặp.
 */
export function RevisionComparison({ tripId, cards, canRun }: { tripId: string; cards: readonly RevisionCardModel[]; canRun: boolean }) {
  const t = useT()
  const { planName, when, pickName } = useRevisionNames()
  const [chosenId, setChosenId] = useState<string>()
  const selected = cards.find((card) => card.id === chosenId) ?? cards.find((card) => card.id === defaultRevisionId(cards.map((item) => item.revision)))
  const columns = useMemo(() => {
    const manyRuns = runGroups(cards).length > 1
    return cards.filter((card) => !card.sameAsSource).map((card): PlanMetricsColumn => ({
      id: card.id,
      label: card.id,
      heading: planName(card),
      // Bản duyệt đã chỉnh tay trùng tên với phương án gốc: thời điểm duyệt phân biệt hai cột
      name: [card.objective ? t(`runs.objectives.${card.objective}`) : null, manyRuns || card.approved ? when(card) : null].filter(Boolean).join(' · ') || null,
      metrics: card.metrics,
      missing: 'empty',
    }))
  }, [cards, planName, when, t])

  const footer = (
    <div className="sticky -bottom-6 z-20 flex flex-wrap items-center gap-2.5 rounded-b-lg border-t border-border bg-surface px-5 py-3.5">
      <span className="mr-auto min-w-0 text-small text-ink-1 tabular-nums">{selected ? t('trips.compare.selectedLabel', { plan: pickName(selected) }) : null}</span>
      {canRun ? (
        <Button variant="secondary" asChild>
          <Link to={`/chuyen/${tripId}/toi-uu`}><Zap strokeWidth={1.5} />{t('trips.compare.runMore')}</Link>
        </Button>
      ) : null}
      {selected ? (
        <Button variant="primary" asChild>
          <Link to={plannerPath({ tripId, jobId: selected.jobId, revisionId: selected.id })}><Box strokeWidth={1.5} />{t('trips.compare.open')}</Link>
        </Button>
      ) : null}
    </div>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-shell py-6 *:flex-none">
      <RevisionPicker cards={cards} selectedId={selected?.id} onSelect={setChosenId} footer={footer} />
      <PlanMetricsTable columns={columns} badge={cards.some((card) => card.isMockResult) ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : undefined} />
      {columns.length < cards.length ? <p className="-mt-1.5 px-1 text-small text-ink-2">{t('trips.compare.approvedSame')}</p> : null}
      <RevisionSettings cards={cards} />
    </div>
  )
}
