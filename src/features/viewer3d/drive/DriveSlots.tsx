import { Route } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import type { DriveMode, DriveStart } from './useDrive'
import type { DriveRouteSource } from './useDriveRouteQuery'

/** Nút "Chạy giả định" ở hàng góc dưới phải khung 3D. Rê chuột hay focus là tải sẵn gói của chế độ. */
export function DriveButton({ buttonRef, busy, preload, open, className, labelClassName }: DriveStart & { className: string; labelClassName: string }) {
  const label = useT()('plannerDrive.start')
  return <Button ref={buttonRef} variant="glass" className={className} aria-busy={busy} aria-label={label} title={label} onPointerEnter={preload} onFocus={preload} onClick={open}>
    <Route strokeWidth={1.5} /><span className={labelClassName}>{label}</span>
  </Button>
}

/** Thanh chạy giả định dưới khung 3D; giao diện nằm trong gói tải lười (`DriveMode.kit`). */
export function DriveDock({ drive: { kit, run, legs, following, follow }, onExit, estimated }: { drive: DriveMode; onExit: () => void; estimated: boolean }) {
  if (!kit || !run) return null
  const { DriveBar } = kit
  return <DriveBar run={run} legs={legs} following={following} onFollow={follow} onExit={onExit} estimated={estimated} />
}

/** Bảng số, bảng tổng kết và câu ghi chú đặt trên khung 3D lúc chạy. */
export function DriveOverlay({ drive: { kit, run, legs }, ...plan }: { drive: DriveMode; source: DriveRouteSource; estimated: boolean; stale: boolean }) {
  if (!kit || !run) return null
  const { DriveHud } = kit
  return <DriveHud run={run} legs={legs} {...plan} />
}
