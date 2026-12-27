import { HandlingClassChip } from '@/components/HandlingClassChip'
import type { HandlingClass } from '@/domain/models'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Loại hàng của một kiện: hàng thường là chữ xám, chỉ loại hàng cần xếp cẩn thận mới mang chip. */
export function HandlingClassLabel({ handlingClass, className }: { handlingClass: HandlingClass; className?: string }) {
  const t = useT()
  if (handlingClass !== 'STANDARD') return <HandlingClassChip handlingClass={handlingClass} className={className} />
  return <span className={cn('text-body text-text-2', className, 'h-auto px-0')}>{t('common.handlingClasses.STANDARD')}</span>
}
