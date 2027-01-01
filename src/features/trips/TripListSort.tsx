import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select'
import { useT } from '@/lib/i18n'

/** Cột sắp được của bảng; `descFirst` là chiều đầu tiên khi chọn cột, như khi bấm tiêu đề cột. */
export type TripSortOption = { readonly id: string; readonly label: string; readonly descFirst: boolean }

/** Ô sắp xếp của danh sách thẻ (dưới 768 px): thẻ không có tiêu đề cột để bấm, nên chọn cột ở một ô và đổi chiều bằng nút cạnh nó. */
export function TripListSort({ options, sortedBy, desc, onSort }: {
  options: readonly TripSortOption[]
  sortedBy: string
  desc: boolean
  onSort: (id: string, desc: boolean) => void
}) {
  const t = useT()
  const label = options.find((option) => option.id === sortedBy)?.label ?? sortedBy
  const Direction = desc ? ArrowDown : ArrowUp
  const direction = t(desc ? 'status.cards.descending' : 'status.cards.ascending')
  return (
    <div className="flex items-center gap-2">
      <Select value={sortedBy} onValueChange={(id) => onSort(id, options.find((option) => option.id === id)?.descFirst ?? false)}>
        <SelectTrigger aria-label={t('status.cards.sortBy')} className="min-w-0 flex-1 shadow-e1 pointer-coarse:h-14 pointer-coarse:text-body-lg">
          <SelectValue>{t('trips.list.chip', { label: t('status.cards.sortBy'), value: label })}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => <SelectItem key={option.id} value={option.id} className="pointer-coarse:h-14 pointer-coarse:text-body-lg">{option.label}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button
        variant="secondary"
        size="icon"
        aria-label={direction}
        title={direction}
        className="flex-none pointer-coarse:size-14"
        onClick={() => onSort(sortedBy, !desc)}
      >
        <Direction strokeWidth={1.5} />
      </Button>
    </div>
  )
}
