import { Badge } from '@/components/ui/Badge'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { orderChanges } from './stop-order-draft'

/** Bảng đặt thứ tự điểm giao đang có cạnh thứ tự mới; điểm đổi chỗ có nhãn chữ (không chỉ màu). Dùng ở hộp hỏi đổi thứ tự và thẻ duyệt tuyến của Lumo. */
export function StopOrderCompare({ before, after, names, className }: {
  /** Mã điểm theo lượt giao đang lưu và theo thứ tự mới. */
  before: readonly string[]
  after: readonly string[]
  names: ReadonlyMap<string, string>
  className?: string
}) {
  const t = useT()
  const name = (id: string | null) => (id === null ? '—' : (names.get(id) ?? '—'))
  return (
    <table aria-label={t('stopOrder.dialog.compare')} className={cn('w-full table-fixed border-collapse text-body text-ink-1', className)}>
      <thead className="border-b border-border text-left text-caption font-semibold text-ink-2">
        <tr>
          <th scope="col" className="w-20 py-2 pr-2">{t('stopOrder.dialog.turn')}</th>
          <th scope="col" className="py-2 pr-4">{t('stopOrder.dialog.before')}</th>
          <th scope="col" className="py-2">{t('stopOrder.dialog.after')}</th>
        </tr>
      </thead>
      <tbody>
        {orderChanges(before, after).map((row) => (
          <tr key={row.number} className="border-b border-line-soft last:border-b-0">
            <th scope="row" className="py-2.5 pr-2 text-left align-top font-mono font-medium tabular-nums">{row.number}</th>
            <td className="py-2.5 pr-4 align-top wrap-break-word text-ink-2">{name(row.before)}</td>
            <td className={cn('py-2.5 align-top wrap-break-word', row.moved && 'font-semibold text-ink-strong')}>
              <span className="mr-2">{name(row.after)}</span>
              {row.moved ? (
                <Badge shape="tag" tone="warning">
                  {row.previous === null ? t('stopOrder.dialog.added') : t('stopOrder.dialog.moved', { was: t('stopOrder.was', { number: row.previous }) })}
                </Badge>
              ) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
