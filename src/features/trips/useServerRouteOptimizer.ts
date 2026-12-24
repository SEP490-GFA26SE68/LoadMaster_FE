import { useState } from 'react'
import { toast } from 'sonner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { useOptimizeBackendTripMutation } from './useTripsQuery'

const TOAST_ID = 'route-optimize-job'

/**
 * "Tối ưu tuyến" của máy chủ: gửi việc rồi theo job tới khi xong. Xong là có ba đề xuất A · B · C ở thẻ Phương án tuyến — chuyến chưa đổi
 * gì cho tới khi điều phối viên duyệt một đề xuất.
 */
export function useServerRouteOptimizer(tripId: string) {
  const t = useT()
  const mutation = useOptimizeBackendTripMutation(tripId)
  const [retrying, setRetrying] = useState(false)

  function run() {
    setRetrying(false)
    toast.info(t('trips.optimization.accepted'), { id: TOAST_ID })
    mutation.mutate(
      {
        onStatus: ({ status }) => {
          setRetrying(status === 'RETRY')
          if (status === 'RETRY') toast.warning(t('trips.optimization.retrying'), { id: TOAST_ID })
        },
      },
      {
        onSuccess: () => toast.success(t('trips.optimization.success'), { id: TOAST_ID }),
        onError: (error) => toast.error(dataErrorMessage(error, t), { id: TOAST_ID }),
        onSettled: () => setRetrying(false),
      },
    )
  }

  return { pending: mutation.isPending, retrying: mutation.isPending && retrying, run }
}

export type ServerRouteOptimizer = ReturnType<typeof useServerRouteOptimizer>
