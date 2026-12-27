import { memo } from 'react'
import { Layers } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { CameraSelect } from './panels/PlannerSelect'
import type { SimulationControlsProps } from './panels/WorkspaceToolbar'

/**
 * Điều khiển mô phỏng trong thanh trên kính tối của Planner từ 1.366 px (V2.3 `Planner3D`, D-51): nút đôi Xếp hàng / Dỡ hàng (`.seg2`)
 * và góc nhìn. Điểm giao đang tập trung chọn ở danh sách điểm góc trái khung 3D (`SceneHud`, từ 1.280 px), không lặp ở đây. Cùng hành
 * vi với `SimulationControls` của thanh công cụ màn hẹp — chỉ khác lớp kính tối; tên truy cập giữ nguyên để test và trình đọc màn hình
 * không phân biệt hai chỗ.
 */
export const PlannerSimulationControls = memo(function PlannerSimulationControls({ kind: active, onKind, preset, onPreset }:
  Pick<SimulationControlsProps, 'kind' | 'onKind' | 'preset' | 'onPreset'>) {
  const t = useT()
  return (
    <>
      <div role="group" aria-label={t('viewer.toolbar.simulation')}
        className="flex shrink-0 gap-0.5 rounded-[11px] border border-sky-glass-border bg-cyan-950/40 p-0.75">
        {(['loading', 'unloading'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={active === kind}
            onClick={() => onKind(kind)}
            className={cn(
              'h-8.5 rounded-sm px-2.5 text-small 2xl:px-3 font-semibold whitespace-nowrap text-sky-text-2 transition-colors duration-(--dur-fast) ease-standard',
              'hover:text-sky-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300',
              // Bản mẫu tô gradient cho nút đang bật; AGENTS mục 5 chỉ cho gradient ở nút chính nên dùng nền cyan đặc mờ
              'aria-pressed:bg-cyan-400/25 aria-pressed:text-sky-text',
              'aria-pressed:ring-1 aria-pressed:ring-cyan-300/50 aria-pressed:ring-inset',
            )}
          >
            {t(kind === 'loading' ? 'viewer.operations.loading' : 'viewer.operations.unloading')}
          </button>
        ))}
      </div>
      <CameraSelect tone="glass" icon={Layers} label={t('viewer.toolbar.camera')} preset={preset} onPreset={onPreset} className="xl:h-9.5" />
    </>
  )
})
