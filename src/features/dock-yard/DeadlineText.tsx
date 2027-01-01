import type { DeadlineLevel } from '@/features/monitoring/monitoring-view'
import { useT } from '@/lib/i18n'

const LEVEL_TONES: Record<DeadlineLevel, string> = { OK: 'text-green-200', AT_RISK: 'text-amber-200', MISSED: 'text-amber-200', UNKNOWN: 'text-sky-text-2' }

/** Mức hạn bằng cùng câu với màn Giám sát; chưa biết thì nói chưa biết, không tô màu cảnh báo. */
export function DeadlineText({ level }: { level: DeadlineLevel }) {
  const t = useT()
  return <span className={LEVEL_TONES[level]}>{level === 'UNKNOWN' ? t('monitoring.list.deadlineUnknown') : t(`common.deadlineStatuses.${level}`)}</span>
}
