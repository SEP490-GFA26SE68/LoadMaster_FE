import { Zap } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useFormat, useT } from '@/lib/i18n'
import type { OptimizationRun } from '@/lib/mock-db'
import type { CandidateCardModel } from './candidate-comparison'
import { usePlacedSentence } from './placed-sentence'
import { RunDetail, RunSummaryStrip } from './RunSummaryStrip'

/**
 * Dải lần chạy của So sánh bản kho mẫu: xếp được bao nhiêu kiện, ai chạy lúc nào, hai lối đi tiếp; thuật toán, thiết lập, seed và thời gian
 * tính nằm trong "Chi tiết lần chạy". Thời gian 0 ms của dữ liệu mẫu không phải số đo nên không có dòng.
 */
export function CandidateRunStrip({ tripId, run, cards, runnerName, canRun }: {
  tripId: string
  run: OptimizationRun
  cards: readonly CandidateCardModel[]
  runnerName: string | null
  canRun: boolean
}) {
  const t = useT()
  const format = useFormat()
  const placed = cards.map((card) => card.placedCount)
  const total = Math.max(...cards.map((card) => card.placedCount + card.unplacedCount))
  const title = usePlacedSentence(total === 0 ? null : { min: Math.min(...placed), max: Math.max(...placed), total }, cards.length)
  const settings = cards[0]?.revision.request.settings
  const onOff = (value: boolean) => (value ? t('trips.compare.on') : t('trips.compare.off'))
  const when = { time: format.time(run.at), date: format.date(run.at) }
  return (
    <RunSummaryStrip
      role="region"
      aria-label={t('trips.compare.candidates.runTitle')}
      title={title}
      note={(
        <p className="text-small text-ink-2 tabular-nums">
          {runnerName ? t('trips.compare.candidates.runLine', { ...when, runner: runnerName }) : t('trips.compare.candidates.runLineNoRunner', when)}
        </p>
      )}
      action={(
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" asChild><Link to={`/chuyen/${tripId}/so-sanh`}>{t('trips.compare.candidates.allRevisions')}</Link></Button>
          {canRun ? (
            <Button variant="secondary" asChild>
              <Link to={`/chuyen/${tripId}/toi-uu`}><Zap strokeWidth={1.5} />{t('trips.compare.candidates.runAgain')}</Link>
            </Button>
          ) : null}
        </div>
      )}
      details={(
        <dl className="m-0 flex flex-col gap-2">
          <RunDetail name="algorithm" label={t('trips.compare.method')}>{t(`runs.algorithms.${run.algorithm}`)}</RunDetail>
          {settings ? (
            <>
              <RunDetail name="lifo" label={t('trips.compare.enforceLifo')}>{onOff(settings.enforceLifo)}</RunDetail>
              <RunDetail name="lowCenter" label={t('trips.compare.lowCenterOfGravity')}>{onOff(settings.prioritizeLowCenterOfGravity)}</RunDetail>
              <RunDetail name="timeLimit" label={t('trips.compare.timeLimit')}>{t('trips.compare.seconds', { value: format.integer(settings.timeLimitSeconds) })}</RunDetail>
              <RunDetail name="seed" label={t('trips.compare.randomSeed')}>{settings.randomSeed === undefined ? t('trips.compare.noSeed') : String(settings.randomSeed)}</RunDetail>
            </>
          ) : null}
          {cards.filter((card) => card.runtimeMs > 0).map((card) => (
            <RunDetail key={card.id} name={`plan-${card.label}`} label={t('trips.compare.candidateTag', { label: card.label })}>
              {t('trips.compare.milliseconds', { value: format.integer(card.runtimeMs) })}
            </RunDetail>
          ))}
          {run.pinnedCount ? <div data-run-pinned className="text-small text-ink-1">{t('trips.compare.candidates.pinned', { count: run.pinnedCount })}</div> : null}
        </dl>
      )}
    />
  )
}
