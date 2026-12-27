import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import type { SuggestionReason } from './packing-suggestion'

/** Số không có phần lẻ thì viết nguyên, có thì một chữ số thập phân. */
const plain = (format: Formatter, value: number) => (Number.isInteger(value) ? format.integer(value) : format.decimal(value))

/** Câu một dòng cho lý do của một ô gợi ý; số định dạng theo ngôn ngữ đang chọn. */
export function suggestionReasonText(reason: SuggestionReason, t: TFunction, format: Formatter): string {
  switch (reason.code) {
    case 'UPRIGHT':
    case 'ANY_ORIENTATION':
      return t(`packingSuggestion.reasons.${reason.code}`, { contents: t(`packingSuggestion.contentKinds.${reason.contents}`) })
    case 'NOT_FRAGILE':
      return t('packingSuggestion.reasons.NOT_FRAGILE', { contents: t(`packingSuggestion.contentKinds.${reason.contents}`) })
    case 'FRAGILE':
    case 'TOP_LOAD_FRAGILE':
      return t(`packingSuggestion.reasons.${reason.code}`)
    case 'TOP_LOAD_NONE':
      return t('packingSuggestion.reasons.TOP_LOAD_NONE', { packaging: t(`packingSuggestion.packagings.${reason.packaging}`) })
    case 'TOP_LOAD':
      return t('packingSuggestion.reasons.TOP_LOAD', topLoadParams(reason, t, format))
    case 'TOP_LOAD_CARTON':
      return t('packingSuggestion.reasons.TOP_LOAD_CARTON', {
        ...topLoadParams(reason, t, format),
        ect: format.integer(reason.ectNPerM),
        thickness: plain(format, reason.thicknessMm),
        safety: plain(format, reason.safetyFactor),
      })
  }
}

function topLoadParams(reason: Extract<SuggestionReason, { code: 'TOP_LOAD' | 'TOP_LOAD_CARTON' }>, t: TFunction, format: Formatter) {
  return {
    packaging: t(`packingSuggestion.packagings.${reason.packaging}`),
    dimensions: format.dimensions(reason.lengthCm, reason.widthCm, reason.heightCm),
    load: format.weight(reason.maxTopLoadKg),
  }
}
