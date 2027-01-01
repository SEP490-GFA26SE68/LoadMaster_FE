import yardPhoto from '@/assets/auth/kho.webp'
import { EmptyState } from '@/components/EmptyState'
import { Card } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Góc kho có kiện dán nhãn mã vạch (ảnh của màn đăng nhập, chỉ để nhìn). Từ 1.280 px là cột phải của màn, hẹp hơn nằm trong thẻ chờ. */
export function LookupYardPhoto({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('relative overflow-hidden bg-cyan-950', className)}>
      <img src={yardPhoto} alt="" width={1440} height={1080} className="absolute inset-0 size-full origin-bottom-right scale-[1.7] xl:scale-[1.3] object-cover object-[100%_100%]" />
    </div>
  )
}

/** Tra cứu kiện khi chưa tra mã nào: lời nhắc, kèm ảnh góc kho khi màn chưa đủ rộng cho cột ảnh riêng. */
export function PackageLookupIdle({ touch }: { touch: boolean }) {
  const t = useT()
  return (
    <Card className="grid overflow-hidden sm:max-xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] xl:min-h-90">
      <EmptyState mascot="empty" className={cn('self-center', touch && '[&_span]:text-body-lg')} title={t('lookup.idle')} />
      <LookupYardPhoto className="min-h-44 max-sm:order-first sm:min-h-80 xl:hidden" />
    </Card>
  )
}
