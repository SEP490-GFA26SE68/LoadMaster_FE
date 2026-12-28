import type { ItemProgress } from './delivery-progress'

/** Các kiện chưa dỡ giống hệt nhau trên màn (tên, khối lượng, loại hàng, bao bì); một kiện lẻ là nhóm một kiện. */
export type DeliveryGroup = { readonly key: string; readonly rows: readonly ItemProgress[] }

export type DeliveryGroups = {
  /** Kiện tài xế phải để mắt: có sự cố, hoàn trả, xác nhận tay chờ duyệt hoặc bị từ chối — luôn hiện riêng từng kiện, đứng đầu. */
  readonly attention: readonly ItemProgress[]
  readonly waiting: readonly DeliveryGroup[]
  /** Kiện đã dỡ, không còn gì phải làm. */
  readonly done: readonly ItemProgress[]
}

function needsAttention({ issue, returned, verification }: ItemProgress): boolean {
  const status = verification?.manual?.status
  return issue !== undefined || returned || status === 'MANUAL_PENDING' || status === 'MANUAL_REJECTED'
}

const keyOf = ({ item }: ItemProgress) => JSON.stringify([item.name, item.weightKg, item.handlingClass, item.packagingKind])

/**
 * Chia kiện của điểm giao để danh sách ngắn lại mà không giấu việc cần làm. Chỉ là cách bày: không đổi thứ tự dỡ của phương án — nhóm
 * đứng theo kiện dỡ sớm nhất của nó, kiện trong nhóm theo thứ tự dỡ.
 */
export function groupDelivery(items: readonly ItemProgress[]): DeliveryGroups {
  const ordered = items.toSorted((a, b) => a.item.unloadingOrder - b.item.unloadingOrder)
  const attention = ordered.filter(needsAttention)
  const rest = ordered.filter((entry) => !needsAttention(entry))
  const groups = new Map<string, ItemProgress[]>()
  for (const entry of rest) {
    if (entry.unloaded) continue
    const group = groups.get(keyOf(entry))
    if (group) group.push(entry)
    else groups.set(keyOf(entry), [entry])
  }
  return { attention, waiting: [...groups].map(([key, rows]) => ({ key, rows })), done: rest.filter((entry) => entry.unloaded) }
}
