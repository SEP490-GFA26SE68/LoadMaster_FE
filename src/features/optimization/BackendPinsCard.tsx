import { useId } from 'react'
import { Switch } from '@/components/ui/Switch'
import { TripFormSection } from '@/features/trips/TripFormSection'
import { useT } from '@/lib/i18n'

/**
 * Phần 3 "Giữ kiện đã ghim" của Thiết lập tối ưu bản máy chủ, khi màn mở từ "Chạy lại giữ ghim" của Planner (`?giu-ghim=<mã phương án>`):
 * công tắc bật sẵn kèm câu nói nó làm gì — vẫn một lần chạy, ba phương án; máy chủ kiểm bộ ghim trước khi chạy. Phương án
 * không còn kiện ghim nào thì chỉ một câu, lần chạy là bình thường.
 */
export function BackendPinsCard({ count, keep, onKeepChange }: { count: number; keep: boolean; onKeepChange: (keep: boolean) => void }) {
  const t = useT()
  const hintId = useId()
  const hint = count === 0 ? t('serverPlans.setup.pins.none') : keep ? t('serverPlans.setup.pins.on', { count }) : t('serverPlans.setup.pins.off')
  return (
    <TripFormSection number={3} title={t('serverPlans.setup.pins.title')}>
      <div className="flex flex-col gap-2">
        {count > 0 ? (
          <Switch label={t('serverPlans.setup.pins.switch', { count })} checked={keep} aria-describedby={hintId} onCheckedChange={onKeepChange} />
        ) : null}
        <p id={hintId} className="text-small text-ink-2">{hint}</p>
      </div>
    </TripFormSection>
  )
}
