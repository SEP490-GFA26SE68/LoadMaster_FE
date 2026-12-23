import { useEffect, useState } from 'react'
import type { ChunkLoader } from './chunk-loader'

/**
 * Giá trị của một gói tải lười; `null` khi còn chờ (nơi gọi vẽ phần chờ). Nạp bằng state chứ không `lazy` + `Suspense`: React giữ lần lộ
 * nội dung của `Suspense` tới đủ 300 ms sau khi hiện phần chờ, nên gói đã về mà màn vẫn đứng ở vòng quay. Dùng cho màn cần mở nhanh
 * (Planner); màn khác giữ `lazy`. Tải hỏng thì ném lại lúc vẽ để màn lỗi của route hiện, như `lazy`.
 */
export function useChunk<Value>(loader: ChunkLoader<Value>): Value | null {
  const [chunk, setChunk] = useState<{ value: Value | null; error?: unknown }>(() => ({ value: loader.ready() }))
  const waiting = chunk.value === null
  useEffect(() => {
    if (!waiting) return
    let mounted = true
    loader.load().then(
      (value) => { if (mounted) setChunk({ value }) },
      (error: unknown) => { if (mounted) setChunk({ value: null, error }) },
    )
    return () => { mounted = false }
  }, [loader, waiting])
  if (chunk.error !== undefined) throw chunk.error
  return chunk.value
}
