import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'

/** Câu của "Tải trên tối đa": để trống (`null`) là không giới hạn, 0 là không đặt gì lên trên, còn lại là khối lượng. */
export function topLoadText(kg: number | null, t: TFunction, format: Formatter): string {
  if (kg === null) return t('sourcing.topLoad.unlimited')
  return kg <= 0 ? t('sourcing.topLoad.none') : format.weight(kg)
}
