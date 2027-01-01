import { useId, useState } from 'react'
import { FoldMotion } from '@/components/FoldMotion'
import { FoldToggle } from '@/components/FoldToggle'
import { Card } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import { runGroups, sameSettings, type RevisionCardModel } from './revision-comparison'
import { useRevisionNames } from './revision-names'
import { RunDetail } from './RunSummaryStrip'

/**
 * Thiết lập đã chạy của các bản lưu, gập lại vì chỉ cần khi tra: mỗi lần chạy một nhóm (ba phương án của một lần chạy cùng thiết lập). Các lần
 * chạy khác thiết lập thì mở sẵn — đó là một khác biệt giữa các phương án đang so.
 */
export function RevisionSettings({ cards }: { cards: readonly RevisionCardModel[] }) {
  const t = useT()
  const format = useFormat()
  const id = useId()
  const { planName, when } = useRevisionNames()
  const groups = runGroups(cards)
  const [open, setOpen] = useState(!sameSettings(groups.map(([first]) => first)))
  const onOff = (value: boolean) => (value ? t('trips.compare.on') : t('trips.compare.off'))
  return (
    <Card className="px-5 py-2.5">
      <FoldToggle open={open} onToggle={() => setOpen((shown) => !shown)} controls={id}>{t('trips.compare.settingsToggle')}</FoldToggle>
      <FoldMotion open={open}>
        <div id={id} hidden={!open} data-run-settings className="mt-1.5 border-t border-line-soft pt-3 pb-1.5">
          <div className="flex flex-col gap-4">
            {groups.map((group) => {
              const [first] = group
              const { settings } = first.revision.request
              return (
                <section key={first.id} className="flex flex-col gap-2">
                  {groups.length > 1 ? (
                    <h3 className="text-small font-semibold text-ink-strong">{format.list([...new Set(group.map(planName))])} · {when(first)}</h3>
                  ) : null}
                  <dl className="m-0 flex flex-col gap-2">
                    <RunDetail name="algorithm" label={t('trips.compare.method')}>{t(`optimization.methods.${settings.method}`)}</RunDetail>
                    <RunDetail name="lifo" label={t('trips.compare.enforceLifo')}>{onOff(settings.enforceLifo)}</RunDetail>
                    <RunDetail name="lowCenter" label={t('trips.compare.lowCenterOfGravity')}>{onOff(settings.prioritizeLowCenterOfGravity)}</RunDetail>
                    <RunDetail name="timeLimit" label={t('trips.compare.timeLimit')}>{t('trips.compare.seconds', { value: format.integer(settings.timeLimitSeconds) })}</RunDetail>
                    <RunDetail name="seed" label={t('trips.compare.randomSeed')}>{settings.randomSeed === undefined ? t('trips.compare.noSeed') : String(settings.randomSeed)}</RunDetail>
                  </dl>
                </section>
              )
            })}
          </div>
        </div>
      </FoldMotion>
    </Card>
  )
}
