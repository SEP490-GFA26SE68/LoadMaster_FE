import { TriangleAlert } from 'lucide-react'
import { useWatch, type Control } from 'react-hook-form'

import { useFormat, useT } from '@/lib/i18n'

import type { PackageFormValues } from './package-form-schema'
import { ruleWarnings } from './packing-rules-check'
import type { PackingSuggestion, SuggestionField } from './packing-suggestion'
import { suggestionReasonText } from './suggestion-reason'

/**
 * Lý do một dòng dưới ô vừa được "Điền gợi ý": chỉ còn khi ô vẫn giữ đúng giá trị đã gợi ý — người dùng sửa ô là dòng đó thôi đúng, nên ẩn.
 * Theo dõi đúng một ô để form không vẽ lại cả khối.
 */
export function SuggestionReasonLine({ control, field, suggestion }: {
  control: Control<PackageFormValues>
  field: SuggestionField
  suggestion: PackingSuggestion | null
}) {
  const t = useT()
  const format = useFormat()
  const value = useWatch({ control, name: field })
  if (!suggestion) return null
  const suggested = suggestion.values[field]
  if ((suggested ?? undefined) !== value) return null
  return (
    <p data-suggestion-reason={field} className="-mt-1 text-fine text-ink-3 pointer-coarse:text-body-lg">
      {suggestionReasonText(suggestion.reasons[field], t, format)}
    </p>
  )
}

/**
 * Cảnh báo không chặn lưu khi các ô quy tắc xếp hàng tự mâu thuẫn (giữ thẳng đứng mà còn hướng nằm, không xếp chồng mà còn tải hay tầng, cho
 * xếp chồng mà σ hay tải đè bằng 0).
 */
export function RuleConsistencyWarnings({ control }: { control: Control<PackageFormValues> }) {
  const t = useT()
  const [orientation, uprightOnly, stackable, maxTopLoadKg, maxLayers, topLoadCapacityKgM2] = useWatch({
    control,
    name: ['orientation', 'uprightOnly', 'stackable', 'maxTopLoadKg', 'maxLayers', 'topLoadCapacityKgM2'],
  })
  const warnings = ruleWarnings({ orientation, uprightOnly, stackable, maxTopLoadKg, maxLayers, topLoadCapacityKgM2 })
  return (
    <ul role="status" className="m-0 flex list-none flex-col gap-1 p-0 empty:hidden">
      {warnings.map((warning) => (
        <li key={warning} className="flex items-start gap-1.5 text-fine text-warning pointer-coarse:text-body-lg">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
          {t(`packingSuggestion.warnings.${warning}`)}
        </li>
      ))}
    </ul>
  )
}

/** Ô "Cho phép xếp chồng" đang tắt: bộ tối ưu sẽ không đặt kiện nào lên kiện này (và tính nó vào sàn của kiện không chồng được). */
export function NotStackableNote({ control }: { control: Control<PackageFormValues> }) {
  const t = useT()
  const stackable = useWatch({ control, name: 'stackable' })
  if (stackable !== false) return null
  return <p data-not-stackable className="-mt-1 text-fine text-ink-2 pointer-coarse:text-body-lg">{t('sourcing.form.notStackable')}</p>
}
