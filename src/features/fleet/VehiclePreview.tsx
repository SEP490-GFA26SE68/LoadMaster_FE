import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useWatch, type Control } from 'react-hook-form'
import { useT } from '@/lib/i18n'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import { EMPTY_PREVIEW, nextFacts, nextPreview, previewFacts, previewVehicle } from './vehicle-preview'
import type { VehicleFormValues } from './vehicle-form'
import { VehiclePreviewReadout } from './VehiclePreviewReadout'
import { VehiclePreviewSkeleton } from './VehiclePreviewSkeleton'

const VehiclePreviewViewer = lazy(() =>
  import('@/features/viewer3d/VehiclePreviewViewer').then((m) => ({ default: m.VehiclePreviewViewer })),
)

/** Gõ liền tay không đẩy từng giá trị trung gian vào scene (LM-042). */
export const PREVIEW_DEBOUNCE_MS = 250

/** jsdom và trình duyệt tắt WebGL không có lớp này: khi đó không tải chunk Three.js, chỉ vẽ phác thảo SVG. */
const HAS_WEBGL = typeof WebGLRenderingContext !== 'undefined'

/**
 * Xem trước 3D ở form xe (LM-042): đọc form bằng `useWatch`, sau 250 ms không gõ mới kiểm phần hình học
 * (`previewVehicle`). Giá trị chưa hợp lệ thì giữ hình hợp lệ gần nhất và báo đang chờ. Dưới mô hình là bảng số
 * (`VehiclePreviewReadout`) của chính hình đang vẽ.
 */
export function VehiclePreview({
  control,
  bodyStyle,
  highlightedObstacleId,
  onHighlightObstacle,
}: {
  control: Control<VehicleFormValues>
  /** Kiểu thân của loại xe đang chọn trong form; vắng thì khung 3D tự chọn dáng theo kích thước. */
  bodyStyle?: VehicleBodyStyle
  highlightedObstacleId: string | null
  onHighlightObstacle: (id: string | null) => void
}) {
  const t = useT()
  const values = useWatch({ control })
  const [preview, setPreview] = useState(() => nextPreview(EMPTY_PREVIEW, previewVehicle(values)))
  const [facts, setFacts] = useState(() => previewFacts(values))

  useEffect(() => {
    const timer = setTimeout(() => {
      setPreview((state) => nextPreview(state, previewVehicle(values)))
      setFacts((state) => nextFacts(state, previewFacts(values)))
    }, PREVIEW_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [values])

  const { vehicle, frame, pending } = preview
  // Khung 3D gọi vật cản bằng số thứ tự của dòng trong bảng, không bằng mã nội bộ; làm nổi và bấm đổi qua lại giữa hai cách gọi
  const numbered = useMemo(
    () => vehicle && { ...vehicle, obstacles: vehicle.obstacles.map((row, index) => ({ ...row, id: String(index + 1) })) },
    [vehicle],
  )
  const highlightedIndex = vehicle?.obstacles.findIndex((row) => row.id === highlightedObstacleId) ?? -1
  return (
    <div className="flex flex-col gap-3">
      {/* Cao theo bề rộng cột, thấp lại trên màn thấp: ở 1.366 × 768 cả thẻ dính (hình + bảng số) nằm trọn trong vùng cuộn của form.
          Thanh góc nhìn nổi ở mép trên khung nên khung cao hơn 4:3; dưới 640 px thanh có hai hàng nút 56 px, khung cao cố định */}
      <div
        role="region"
        aria-label={t('fleet.preview.label')}
        className="relative h-100 overflow-hidden sm:aspect-8/7 sm:h-auto sm:max-h-132 xl:min-h-69 xl:max-h-[min(33rem,calc(100dvh-28.5rem))] rounded-md border border-border-dark bg-canvas-1"
        data-preview-pending={pending}
      >
        {vehicle && numbered && frame && HAS_WEBGL ? (
          <Suspense
            fallback={
              <div role="status" aria-label={t('fleet.preview.loading')}>
                <VehiclePreviewSkeleton vehicle={vehicle} loading />
              </div>
            }
          >
            <VehiclePreviewViewer
              vehicle={numbered}
              vehicleBodyStyle={bodyStyle}
              frameVehicle={frame}
              highlightedObstacleId={highlightedIndex < 0 ? null : String(highlightedIndex + 1)}
              onObstacleSelect={(id) => onHighlightObstacle(id === null ? null : (vehicle.obstacles[Number(id) - 1]?.id ?? null))}
            />
          </Suspense>
        ) : (
          <VehiclePreviewSkeleton vehicle={vehicle} loading={false} />
        )}
        {pending ? (
          <span
            role="status"
            className="pointer-events-none absolute bottom-3 left-3 rounded-sm border border-border-dark bg-panel-dark px-2 py-1 text-caption text-glass-dark-text"
          >
            {t('fleet.preview.pending')}
          </span>
        ) : null}
      </div>
      {vehicle ? <VehiclePreviewReadout vehicle={vehicle} facts={facts} /> : null}
      <p className="text-fine text-glass-dark-muted">{HAS_WEBGL ? t('fleet.preview.hint') : t('fleet.preview.unsupported')}</p>
    </div>
  )
}
