import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useT } from '@/lib/i18n'
import { whenIdle } from '@/lib/when-idle'
import { comparisonPageChunk } from './comparison-page-chunk'
import { mockFinaleCards } from './mock-finale'
import type { RunOutcome } from './optimization-api'
import type { RunDialogFinale } from './OptimizationRunDialog'
import { finaleCards, type FinaleCard } from './run-stage/run-finale'
import { useFinaleExit, useFinaleMotion } from './run-stage/useFinale'

type SavedRun = { readonly runId: string; readonly compareTo: string; readonly cards: readonly FinaleCard[]; readonly unplaced: number }

/**
 * Lần chạy của kho mẫu vừa lưu xong: cảnh kết dựng từng phương án rồi mở So sánh của lần chạy đó; người xem chọn giảm chuyển động hay tab
 * đang ẩn thì mở ngay. Toast kết quả (xếp đủ, hay còn bao nhiêu kiện chưa xếp) hiện đúng một lần lúc rời hộp; đóng hộp để ở lại thì không
 * có toast "đang mở màn so sánh", chỉ còn cảnh báo kiện chưa xếp.
 */
export function useMockFinale(tripId: string): { finale: RunDialogFinale | null; celebrate: (outcome: Extract<RunOutcome, { kind: 'saved' }>) => void } {
  const t = useT()
  const navigate = useNavigate()
  const motion = useFinaleMotion()
  const [saved, setSaved] = useState<SavedRun | null>(null)
  const told = useRef<string | null>(null)
  const playing = saved !== null && saved.cards.length > 0

  /** `false` khi lần chạy này đã báo: người dùng tự bấm trước khi cảnh hết giờ. */
  const announce = useCallback((run: SavedRun, opening: boolean): boolean => {
    if (told.current === run.runId) return false
    told.current = run.runId
    if (run.unplaced > 0) toast.warning(t('optimization.partial', { count: run.unplaced }))
    else if (opening) toast.success(t('optimization.done'))
    return true
  }, [t])

  useEffect(() => (playing ? whenIdle(comparisonPageChunk.preload) : undefined), [playing])

  const handleLeave = useCallback(() => {
    if (saved !== null && announce(saved, true)) void navigate(saved.compareTo)
  }, [saved, announce, navigate])
  useFinaleExit(saved?.runId ?? null, saved?.cards.length ?? 0, handleLeave)

  return {
    finale: saved === null || !playing ? null : {
      cards: saved.cards,
      compareTo: saved.compareTo,
      onView: () => { announce(saved, true) },
      onClose: () => {
        announce(saved, false)
        setSaved(null)
      },
    },
    celebrate: ({ run, revisions }) => setSaved({
      runId: run.id,
      compareTo: `/chuyen/${tripId}/so-sanh?lan-chay=${encodeURIComponent(run.id)}`,
      cards: motion ? finaleCards(mockFinaleCards(revisions)) : [],
      // Kết quả một phần: không phương án nào xếp hết — số kiện chưa xếp của phương án xếp được nhiều nhất
      unplaced: Math.min(...revisions.map((revision) => revision.result.unplacedPackages.length)),
    }),
  }
}
