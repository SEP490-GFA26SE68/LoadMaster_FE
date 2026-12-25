import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { toast } from 'sonner'
import { useT } from '@/lib/i18n'
import type { ScenePlacement, ViewerSceneModel } from '../scene-types'
import { driveChunk, type DriveKit } from './drive-chunk'
import type { DriveLeg, DriveRun } from './drive-types'
import { useDriveFacts } from './useDriveFacts'
import { useDriveKeys } from './useDriveKeys'

/** Phần của "Chạy giả định" mà khung 3D, thanh chạy và bảng số cùng đọc. */
export type DriveMode = {
  kit: DriveKit | null
  /** `null`: chế độ không mở. */
  run: DriveRun | null
  /** Số của từng chặng; chặng chưa tính xong là `null`. */
  legs: readonly (DriveLeg | null)[]
  /** Thứ đang đặt trên khung 3D, để máy quay chừa chỗ: bảng số của chặng, hay bảng tổng kết khi giao xong. `null`: chế độ không mở. */
  hud: 'drive' | 'summary' | null
  /** Máy quay đi theo xe; thôi từ lúc người xem tự xoay cảnh. */
  following: boolean
  takeCamera: () => void
  follow: () => void
}

/** Nút "Chạy giả định". */
export type DriveStart = {
  /** Đang tải gói hay dựng lượt chạy. */
  busy: boolean
  open: () => void
  preload: () => void
  buttonRef: RefObject<HTMLButtonElement | null>
}

export const IDLE_DRIVE: DriveMode = { kit: null, run: null, legs: [], hud: null, following: true, takeCamera: () => {}, follow: () => {} }

const NEVER = () => () => {}

function useHud(run: DriveRun | null): DriveMode['hud'] {
  const finished = useSyncExternalStore(run?.controls.subscribe ?? NEVER, () => run?.controls.getSnapshot().status === 'finished')
  return run ? finished ? 'summary' : 'drive' : null
}

/** Tab ẩn hay có lớp modal (Radix khoá con trỏ của `body`) thì xe đứng chờ, xong thì tự chạy tiếp — khác bấm Dừng. */
function useDriveHolds(run: DriveRun | null) {
  useEffect(() => {
    if (!run) return
    const { hold, release } = run.controls
    const watchTab = () => document.hidden ? hold('hidden') : release('hidden')
    const watchDialog = () => document.body.style.pointerEvents === 'none' ? hold('dialog') : release('dialog')
    const observer = new MutationObserver(watchDialog)
    observer.observe(document.body, { attributes: true, attributeFilter: ['style'] })
    document.addEventListener('visibilitychange', watchTab)
    watchTab()
    watchDialog()
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', watchTab) }
  }, [run])
}

/**
 * "Chạy giả định" của một phiên Planner: xe chở đúng hàng của phương án đang xem đi qua từng điểm giao. Mở là chụp lại chỗ xếp đang có hiệu lực
 * rồi dựng lượt chạy trong gói tải lười; đóng thì khung 3D, thanh mô phỏng và chỗ con trỏ về như trước.
 */
export function useDrive({ model, placements, still, onOpen }: {
  model: ViewerSceneModel
  placements: readonly ScenePlacement[]
  /** Giảm chuyển động: đi qua từng cảnh đứng yên. */
  still: boolean
  /** Dọn những gì tranh khung 3D: dừng phát lại, bỏ tập trung kiện, đóng hộp thông tin. */
  onOpen: () => void
}): { mode: DriveMode; start: DriveStart | undefined; close: () => void } {
  const t = useT()
  const [kit, setKit] = useState(driveChunk.ready)
  const [run, setRun] = useState<DriveRun | null>(null)
  const [busy, setBusy] = useState(false)
  const [following, setFollowing] = useState(true)
  const legs = useDriveFacts(kit, run)
  const hud = useHud(run)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const latest = useRef({ model, placements, still, onOpen })
  useEffect(() => { latest.current = { model, placements, still, onOpen } })

  const open = useCallback(() => {
    setBusy(true)
    driveChunk.load().then((loaded) => {
      const { onOpen: prepare, ...plan } = latest.current
      const next = loaded.createDriveRun(plan)
      setBusy(false)
      if (!next) return
      prepare()
      setKit(loaded)
      setFollowing(true)
      setRun(next)
    }).catch(() => { setBusy(false); toast.error(t('plannerDrive.loadFailed')) })
  }, [t])
  const close = useCallback(() => setRun(null), [])
  const takeCamera = useCallback(() => setFollowing(false), [])
  const follow = useCallback(() => setFollowing(true), [])

  // Nút nằm ở hàng góc, hàng này gỡ đi trong lúc chạy: đóng xong nút dựng lại rồi mới nhận con trỏ
  const wasOpen = useRef(false)
  useEffect(() => {
    if (!run && wasOpen.current) buttonRef.current?.focus()
    wasOpen.current = run !== null
  }, [run])
  useDriveHolds(run)
  useDriveKeys(run, close)

  const mode = useMemo(() => ({ kit, run, legs, hud, following, takeCamera, follow }), [kit, run, legs, hud, following, takeCamera, follow])
  const available = placements.length > 0
  const start = useMemo(() => available ? { busy, open, preload: driveChunk.preload, buttonRef } : undefined, [available, busy, open])
  return { mode, start, close }
}
