import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { fetchBestLayout } from './best-layout-api'
import type { RealLayout } from './run-stage/real-layout'

/**
 * Cách xếp thật tốt nhất của lần chạy đang mở; `null` khi máy chủ chưa gửi, đang đọc lần đầu, hay đọc lỗi — nơi gọi vẽ khối mẫu. Mỗi
 * `layoutSeq` đọc đúng một lần. Bước lưu kết quả máy chủ thôi gửi số đó, hình giữ cách xếp cuối của **cùng lần chạy**; lần chạy khác thì
 * bắt đầu lại từ đầu.
 */
export function useBestLayout(jobId: string | null, layoutSeq: number | null, enabled: boolean): RealLayout | null {
  const [latest, setLatest] = useState({ jobId, layoutSeq })
  const seq = layoutSeq ?? (latest.jobId === jobId ? latest.layoutSeq : null)
  if (latest.jobId !== jobId || latest.layoutSeq !== seq) setLatest({ jobId, layoutSeq: seq })
  const query = useQuery({
    queryKey: ['optimization-best-layout', jobId, seq],
    queryFn: () => fetchBestLayout(jobId!),
    enabled: enabled && jobId !== null && seq !== null,
    staleTime: Infinity,
    retry: false,
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === jobId ? previous : undefined),
  })
  return query.data ?? null
}
