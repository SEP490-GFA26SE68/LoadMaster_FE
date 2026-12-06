import { zodResolver } from '@hookform/resolvers/zod'
import { Lightbulb } from 'lucide-react'
import { useId, useState } from 'react'
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/SelectField'
import { useT } from '@/lib/i18n'

import type { PackageFormValues } from './package-form-schema'
import {
  CONTENT_KINDS, PACKAGING_KINDS, suggestPackingRules, type PackingSuggestion, type SuggestedValues, type SuggestionField,
} from './packing-suggestion'

const schema = z.object({ packaging: z.enum(PACKAGING_KINDS), contents: z.enum(CONTENT_KINDS) })
type ChoiceValues = z.infer<typeof schema>

const FIELDS = [
  'orientation', 'uprightOnly', 'fragilityLevel', 'stackable', 'topLoadCapacityKgM2', 'maxTopLoadKg', 'maxLayers', 'minSupportRatio',
] as const satisfies readonly SuggestionField[]

/** Giá trị gợi ý → giá trị của ô trong form kiện: `null` (để trống) là `undefined` như ô số trống. */
function formValueOf<F extends SuggestionField>(values: SuggestedValues, field: F) {
  const value = values[field]
  return (value === null ? undefined : value) as PackageFormValues[F]
}

/**
 * Khối "Gợi ý quy tắc xếp hàng" của form kiện (máy chủ), chỉ khi kiện không gắn loại kiện: hai ô chọn bao bì và hàng bên trong (form riêng,
 * không gửi đi), nút phụ "Điền gợi ý" điền các ô quy tắc bằng `setValue` (đánh dấu đã sửa, kiểm lại) — không bao giờ lưu. Thiếu kích thước
 * hay khối lượng thì nút mờ kèm lý do ngay cạnh. `onFilled` nhận gợi ý để từng ô hiện lý do của nó.
 */
export function PackingSuggestionPanel({ form, onFilled }: {
  form: UseFormReturn<PackageFormValues>
  onFilled: (suggestion: PackingSuggestion) => void
}) {
  const t = useT()
  const reasonId = useId()
  const [filled, setFilled] = useState(false)
  const choices = useForm<ChoiceValues>({ resolver: zodResolver(schema), defaultValues: { packaging: 'CARTON_3PLY', contents: 'STANDARD' } })
  const [packaging, contents] = useWatch({ control: choices.control, name: ['packaging', 'contents'] })
  const [lengthCm, widthCm, heightCm, weightKg] = useWatch({ control: form.control, name: ['lengthCm', 'widthCm', 'heightCm', 'weightKg'] })
  const suggestion = suggestPackingRules({
    packaging, contents, lengthCm: lengthCm ?? Number.NaN, widthCm: widthCm ?? Number.NaN, heightCm: heightCm ?? Number.NaN, weightKg,
  })

  function handleFill() {
    if (!suggestion) return
    for (const field of FIELDS) {
      form.setValue(field, formValueOf(suggestion.values, field), { shouldDirty: true, shouldValidate: true })
    }
    onFilled(suggestion)
    setFilled(true)
  }

  return (
    <div data-packing-suggestion className="flex flex-col gap-3 rounded-md border border-border bg-surface p-3">
      <div className="flex items-start gap-2">
        <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={1.5} />
        <div className="flex flex-col gap-1">
          <h4 className="text-body font-semibold text-ink-1 pointer-coarse:text-body-lg">{t('packingSuggestion.title')}</h4>
          <p className="text-small text-ink-2 pointer-coarse:text-body-lg">{t('packingSuggestion.description')}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          control={choices.control}
          name="packaging"
          label={t('packingSuggestion.packaging')}
          options={PACKAGING_KINDS.map((value) => ({ value, label: t(`packingSuggestion.packagings.${value}`) }))}
        />
        <SelectField
          control={choices.control}
          name="contents"
          label={t('packingSuggestion.contents')}
          options={CONTENT_KINDS.map((value) => ({ value, label: t(`packingSuggestion.contentKinds.${value}`) }))}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          className="pointer-coarse:h-14 pointer-coarse:text-body-lg"
          disabled={!suggestion}
          aria-describedby={suggestion ? undefined : reasonId}
          onClick={handleFill}
        >
          {t('packingSuggestion.fill')}
        </Button>
        {suggestion ? null : <p id={reasonId} className="text-small text-ink-2 pointer-coarse:text-body-lg">{t('packingSuggestion.needInputs')}</p>}
      </div>
      <p role="status" className="text-small text-ink-2 empty:hidden pointer-coarse:text-body-lg">{filled ? t('packingSuggestion.filled') : ''}</p>
    </div>
  )
}
