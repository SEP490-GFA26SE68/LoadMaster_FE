import { useEffect, useState } from 'react'

/** Giữ giá trị cuối thêm `ms` sau khi nó mất, để phần tử mờ đi rồi mới gỡ. */
export function useLinger<T>(value: T | null, ms: number): { readonly value: T | null; readonly isLeaving: boolean } {
  const [held, setHeld] = useState<T | null>(value)
  if (value !== null && held !== value) setHeld(value)

  const isLeaving = value === null && held !== null
  useEffect(() => {
    if (!isLeaving) return
    const timer = setTimeout(() => setHeld(null), ms)
    return () => clearTimeout(timer)
  }, [isLeaving, ms])

  return { value: value ?? held, isLeaving }
}
