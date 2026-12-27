import { useMemo } from 'react'
import { useFormat, useT } from '@/lib/i18n'
import type { RevisionCardModel } from './revision-comparison'

/** Tên người đọc hiểu của một bản lưu — "Phương án B", "Phương án lưu 2" — và thời điểm của nó. Mã bản không hiện trên màn. */
export function useRevisionNames() {
  const t = useT()
  const format = useFormat()
  return useMemo(() => {
    const planName = (card: RevisionCardModel) => (card.candidate
      ? t('trips.compare.candidateTag', { label: card.candidate })
      : t('trips.compare.savedPlan', { number: format.integer(card.savedNumber ?? 0) }))
    const when = ({ revision }: RevisionCardModel) => {
      const at = revision.approvedAt ?? revision.createdAt
      return t(revision.approvedAt ? 'trips.compare.approvedAt' : 'trips.compare.createdAt', { time: format.time(at), date: format.date(at) })
    }
    return { planName, when, pickName: (card: RevisionCardModel) => t('trips.compare.pick', { plan: planName(card), when: when(card) }) }
  }, [t, format])
}
