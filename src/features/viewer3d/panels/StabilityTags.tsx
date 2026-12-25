import { TriangleAlert } from 'lucide-react'
import type { LoosePackage, RestraintSituation } from '@/domain/plan-metrics'
import { useFormat, useT } from '@/lib/i18n'
import { GlassChip } from './scene-ui'

/** Hai nhãn cảnh báo ổn định của một kiện: "Dễ đổ", "Dễ trượt" khi phanh gấp hay vào cua. Kiện đứng vững thì không vẽ gì. */
export function StabilityTags({ loose }: { loose: LoosePackage | undefined }) {
  const t = useT()
  if (!loose) return null
  return <>
    {loose.tipsWhen.length > 0 ? <GlassChip tone="warn" size="tag"><TriangleAlert strokeWidth={1.5} aria-hidden />{t('planMetrics.restraint.tags.tip')}</GlassChip> : null}
    {loose.slidesWhen.length > 0 ? <GlassChip tone="warn" size="tag"><TriangleAlert strokeWidth={1.5} aria-hidden />{t('planMetrics.restraint.tags.slide')}</GlassChip> : null}
  </>
}

/** Câu đầy đủ ở thẻ kiện đang chọn: dễ đổ / dễ trượt trong tình huống nào. */
export function StabilityLines({ loose }: { loose: LoosePackage }) {
  const t = useT()
  const format = useFormat()
  const when = (situations: readonly RestraintSituation[]) => format.list(situations.map((item) => t(`planMetrics.restraint.when.${item}`)))
  return <>
    {loose.tipsWhen.length > 0 ? <li>{t('planMetrics.restraint.tipWhen', { when: when(loose.tipsWhen) })}</li> : null}
    {loose.slidesWhen.length > 0 ? <li>{t('planMetrics.restraint.slideWhen', { when: when(loose.slidesWhen) })}</li> : null}
  </>
}
