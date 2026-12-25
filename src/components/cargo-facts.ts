import type { HandlingClass } from '@/domain/models'
import type { TFunction } from '@/lib/i18n'
import type { PackagingKind } from '@/types/packaging-kind'

/** Một dòng nhãn + chữ của thẻ kiện. */
export type CargoFact = { readonly key: 'handlingClass' | 'packaging'; readonly label: string; readonly value: string }

/**
 * Dòng "Loại hàng" và "Bao bì" của một kiện, theo đúng thứ tự hiện — dùng chung cho thẻ kiện của Planner, hai thẻ kiện của kho và dòng
 * kiện của tài xế. Trường nào nguồn không nói thì không có dòng đó: máy chủ cũ không trả, hay kiện chưa khai bao bì, thì màn im lặng.
 */
export function cargoFacts(
  { handlingClass, packagingKind }: { readonly handlingClass?: HandlingClass | undefined; readonly packagingKind?: PackagingKind | undefined },
  t: TFunction,
): readonly CargoFact[] {
  const facts: CargoFact[] = []
  if (handlingClass) facts.push({ key: 'handlingClass', label: t('viewer.selected.handlingClass'), value: t(`common.handlingClasses.${handlingClass}`) })
  if (packagingKind) facts.push({ key: 'packaging', label: t('viewer.selected.packaging'), value: t(`packingSuggestion.packagings.${packagingKind}`) })
  return facts
}
