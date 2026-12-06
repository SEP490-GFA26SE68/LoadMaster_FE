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
    case 'FRAGILITY':
      return t('packingSuggestion.reasons.FRAGILITY', { contents: t(`packingSuggestion.contentKinds.${reason.contents}`), level: format.integer(reason.level) })
    case 'STACKABLE':
    case 'NOT_STACKABLE':
    case 'SIGMA_FIXED':
    case 'SIGMA_NONE':
    case 'TOP_LOAD_NONE':
      return t(`packingSuggestion.reasons.${reason.code}`, { packaging: t(`packingSuggestion.packagings.${reason.packaging}`) })
    case 'SIGMA_MCKEE':
      return t(reason.fragile ? 'packingSuggestion.reasons.SIGMA_MCKEE_FRAGILE' : 'packingSuggestion.reasons.SIGMA_MCKEE', {
        packaging: t(`packingSuggestion.packagings.${reason.packaging}`),
        ect: format.integer(reason.ectNPerM),
        thickness: plain(format, reason.thicknessMm),
        safety: plain(format, reason.safetyFactor),
      })
    case 'TOP_LOAD':
      return t(reason.fragile ? 'packingSuggestion.reasons.TOP_LOAD_FRAGILE' : 'packingSuggestion.reasons.TOP_LOAD', {
        packaging: t(`packingSuggestion.packagings.${reason.packaging}`),
        dimensions: format.dimensions(reason.lengthCm, reason.widthCm, reason.heightCm),
        load: format.weight(reason.maxTopLoadKg),
      })
    case 'LAYERS':
      return t('packingSuggestion.reasons.LAYERS', {
        load: format.weight(reason.maxTopLoadKg),
        weight: format.weight(reason.weightKg),
        layers: format.integer(reason.layers),
      })
    case 'LAYERS_NONE':
      return t('packingSuggestion.reasons.LAYERS_NONE')
    case 'SUPPORT_DEFAULT':
      return t('packingSuggestion.reasons.SUPPORT_DEFAULT', { ratio: format.percent(reason.ratio * 100) })
  }
}
