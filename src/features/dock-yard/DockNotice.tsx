import { CloudOff } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useFormat, useT } from '@/lib/i18n'
import type { YardGap } from './useDockYardQuery'

/** Một dòng nói phần nào của sân chưa đọc được; phần còn lại vẫn đúng nên không che gì. */
export function DockNotice({ gaps, isRetrying, onRetry }: { gaps: readonly YardGap[]; isRetrying: boolean; onRetry: () => void }) {
  const t = useT()
  const format = useFormat()
  const names = (stale: boolean) => format.list(gaps.filter((gap) => gap.stale === stale).map((gap) => t(`dockYard.gaps.sources.${gap.source}`)))
  const missing = names(false)
  const stale = names(true)
  return (
    <div role="status" className="empty:hidden">
      {gaps.length > 0 ? (
        <div className="px-shell py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-l-2 border-amber-500 bg-sky-glass py-2 pr-3 pl-4 text-body text-sky-text max-lg:text-body-lg">
            <CloudOff aria-hidden className="size-5 flex-none text-amber-200" strokeWidth={1.5} />
            <p className="min-w-0 flex-1 basis-64">
              {missing ? <span>{t('dockYard.gaps.missing', { sources: missing })} </span> : null}
              {stale ? <span>{t('dockYard.gaps.stale', { sources: stale })}</span> : null}
            </p>
            <Button variant="glass" size="md" loading={isRetrying} onClick={onRetry} className="pointer-coarse:h-14">
              {t('dockYard.gaps.retry')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
