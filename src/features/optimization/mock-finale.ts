import { revisionThumbnail } from '@/components/revision-thumbnail'
import { planLabelAt } from '@/domain/models'
import type { Revision } from '@/lib/mock-db'
import type { FinaleCard } from './run-stage/run-finale'

/**
 * Thẻ của cảnh kết từ các phương án kho mẫu vừa lưu, theo thứ tự A · B · C: số kiện, tỷ lệ lấp đầy và hình dựng từ chính chỗ xếp của
 * phương án. Thuần.
 */
export function mockFinaleCards(revisions: readonly Pick<Revision, 'id' | 'request' | 'result' | 'run'>[]): FinaleCard[] {
  return revisions.map(({ id, request, result, run }, index) => ({
    key: id,
    label: run?.label ?? planLabelAt(index),
    objective: run?.objective ?? null,
    placed: result.placements.length,
    total: result.placements.length + result.unplacedPackages.length,
    volumePercent: result.metrics.volumeUtilizationPercent,
    // Cả phương án: `finaleFigure` tự bỏ mặt khuất rồi mới tới trần số mặt
    thumbnail: revisionThumbnail(request, result.placements, Infinity),
  }))
}
