import { useSyncExternalStore } from 'react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { MUTED } from '../panels/scene-ui'
import { announcement, isRolling } from './drive-text'
import type { DriveRun } from './drive-types'

/**
 * Chữ đặt trên khung 3D lúc chạy giả định: câu nói hình không theo tỉ lệ thời gian và quãng đường, cùng câu cho trình đọc màn hình. Màn hẹp chỉ
 * hiện câu ghi chú ở quãng đầu và khi xe đứng, để không che xe.
 */
export function DriveStatus({ run: { controls, stops } }: { run: DriveRun }) {
  const t = useT()
  const snapshot = useSyncExternalStore(controls.subscribe, controls.getSnapshot)
  const { status, phase, stopIndex } = snapshot
  const quiet = status === 'running' && (stopIndex > 0 || !isRolling(phase))
  return <>
    <p data-drive-note className={cn('pointer-events-none absolute top-3 left-3 z-10 mr-3 max-w-md rounded-lg bg-canvas-1/75 px-3 py-1.5 text-body-lg lg:right-3 lg:left-auto lg:mr-0 lg:text-right xl:text-caption', MUTED, quiet && 'max-xl:hidden')}>
      {t('plannerDrive.illustration')}
    </p>
    <p role="status" className="sr-only">{announcement(t, snapshot, stops)}</p>
  </>
}
