import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router'
import type { VehicleConfig } from '@/domain/models'
import { whenIdle } from '@/lib/when-idle'
import { runFailed } from './backend-job-status'
import { comparisonPageChunk } from './comparison-page-chunk'
import { jobPlansOf } from './load-plans-backend-api'
import { finaleCards, type FinaleCard } from './run-stage/run-finale'
import { useFinaleExit, useFinaleMotion } from './run-stage/useFinale'
import { serverFinaleCards } from './server-finale'
import type { RunSnapshot } from './useBackendOptimizationAction'
import { jobPlansKey } from './useLoadPlansQuery'

const NO_CARDS: readonly FinaleCard[] = []

/**
 * Lần chạy của máy chủ vừa xong và có phương án: dựng thẻ cho cảnh kết rồi mở So sánh của lần chạy đó, một lần. Phương án vừa đọc được đặt
 * sẵn vào truy vấn của màn So sánh và gói của màn đó đã tải từ trước (`PreloadNextScreens`), chưa thì tải lúc cảnh kết đang chạy, nên mở
 * ra là có hình. Trả danh sách rỗng khi không có cảnh kết: người xem chọn giảm chuyển động, phương án không dựng được thẻ, hay hộp đã đóng (`open`) — đóng hộp thì ở lại màn đang đứng. Lần
 * chạy không ra phương án (`runFailed`, kể cả `NO_SOLUTION` có lưu một phương án rỗng) thì không mở gì: hộp ở lại nói lý do.
 */
export function useRunCompletion({ run, open, tripCode, vehicle }: {
  run: RunSnapshot | null
  open: boolean
  tripCode: string
  vehicle: VehicleConfig | null
}): readonly FinaleCard[] {
  const navigate = useNavigate()
  const client = useQueryClient()
  const motion = useFinaleMotion()
  const jobId = run?.jobId ?? null
  const usable = run?.job?.finished === true && !runFailed(run.job.status)
  const saved = usable && run.plans !== null && run.plans.length > 0 ? run.plans : null
  const plans = useMemo(() => (saved === null ? null : jobPlansOf(saved)), [saved])
  const cards = useMemo(
    () => (open && motion && plans !== null ? finaleCards(serverFinaleCards(plans, vehicle ?? undefined)) : NO_CARDS),
    [open, motion, plans, vehicle],
  )
  const playing = cards.length > 0

  useEffect(() => {
    if (jobId !== null && plans !== null) client.setQueryData(jobPlansKey(tripCode, jobId), plans)
  }, [client, jobId, plans, tripCode])

  useEffect(() => (playing ? whenIdle(comparisonPageChunk.preload) : undefined), [playing])

  const handleLeave = useCallback(() => {
    if (jobId === null) return
    const to = `/chuyen/${encodeURIComponent(tripCode)}/so-sanh?lan-chay=${encodeURIComponent(jobId)}`
    // Người dùng vừa bấm "Xem các phương án" mà màn kia chưa kịp hiện: đường dẫn đã đổi, không ghi thêm một mục lịch sử nữa
    if (`${window.location.pathname}${window.location.search}` !== to) void navigate(to)
  }, [navigate, tripCode, jobId])
  useFinaleExit(open && saved !== null ? jobId : null, cards.length, handleLeave)
  return cards
}
