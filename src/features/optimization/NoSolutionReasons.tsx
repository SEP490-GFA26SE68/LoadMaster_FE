import { Banner } from '@/components/Banner'
import { useT } from '@/lib/i18n'

import { CapacityIssueList } from './CapacityCard'
import { useCapacityCheckQuery } from './useCapacityCheckQuery'

/**
 * Lần chạy "Không có lời giải" (máy chủ): các issue của kiểm sức chở **hiện tại** của chuyến là lý do có thể — ghi rõ là theo dữ liệu hiện tại,
 * vì hàng hay xe có thể đã đổi sau lần chạy. Không issue nào, máy chủ cũ (404) hay đọc lỗi: một câu chung. Đang đọc thì chưa nói gì.
 */
export function NoSolutionReasons({ tripId }: { tripId: string }) {
  const t = useT()
  const capacity = useCapacityCheckQuery(tripId)
  if (capacity.isPending) return null
  const check = capacity.data ?? null
  return (
    <Banner tone="warning">
      <div data-no-solution-reasons className="flex flex-col gap-2">
        {check !== null && check.issues.length > 0 ? (
          <>
            <p className="font-medium">{t('capacityCheck.noSolution.heading')}</p>
            <CapacityIssueList check={check} codes={check.issues} />
          </>
        ) : <p>{t('capacityCheck.noSolution.generic')}</p>}
      </div>
    </Banner>
  )
}

