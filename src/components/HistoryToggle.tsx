import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Nút "Xem thêm n lần" / "Thu gọn" cuối một thẻ lịch sử (`useRecentHistory`); không còn gì bị gập thì không có nút. */
export function HistoryToggle({ hiddenCount, expanded, onToggle }: { hiddenCount: number; expanded: boolean; onToggle: () => void }) {
  const t = useT()
  if (hiddenCount === 0) return null
  return (
    <Button variant="ghost" size="sm" className="self-start" aria-expanded={expanded} onClick={onToggle}>
      <ChevronDown className={cn('size-4', expanded && 'rotate-180')} aria-hidden />
      {expanded ? t('common.showLess') : t('common.showMoreRuns', { count: hiddenCount })}
    </Button>
  )
}
