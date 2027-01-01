import { expect, test } from 'vitest'
import type { DeliveryIssue, PackageVerification } from '@/lib/mock-db'
import { groupDelivery } from './delivery-groups'
import type { ItemProgress } from './delivery-progress'

const row = (id: string, order: number, extra: Partial<ItemProgress> = {}, item: Partial<ItemProgress['item']> = {}): ItemProgress => ({
  item: { id, packageId: id, name: 'Thùng nước 24 chai', weightKg: 12, unloadingOrder: order, ...item },
  unloaded: false, issue: undefined, returned: false, verification: undefined, ...extra,
})
const manual = (status: 'MANUAL_PENDING' | 'MANUAL_APPROVED' | 'MANUAL_REJECTED') => ({ method: 'MANUAL', manual: { status } }) as unknown as PackageVerification
const ids = (rows: readonly ItemProgress[]) => rows.map((entry) => entry.item.id)

test('kiện giống hệt nhau (tên, khối lượng, loại hàng, bao bì) thành một nhóm; kiện khác một điều thì đứng riêng', () => {
  const { waiting } = groupDelivery([
    row('a', 1), row('b', 2), row('c', 3, {}, { weightKg: 12.5 }), row('d', 4), row('e', 5, {}, { handlingClass: 'HAZARDOUS' }),
  ])
  expect(waiting.map((entry) => ids(entry.rows))).toStrictEqual([['a', 'b', 'd'], ['c'], ['e']])
})

test('nhóm đứng theo kiện dỡ sớm nhất của nó, kiện trong nhóm theo thứ tự dỡ', () => {
  const { waiting } = groupDelivery([row('b2', 9), row('x', 3, {}, { name: 'Bao gạo' }), row('b1', 2)])
  expect(waiting.map((entry) => ids(entry.rows))).toStrictEqual([['b1', 'b2'], ['x']])
})

test('kiện cần chú ý không bao giờ nằm trong nhóm hay trong phần đã dỡ', () => {
  const issue = { kind: 'DAMAGED' } as unknown as DeliveryIssue
  const { attention, waiting, done } = groupDelivery([
    row('ok', 1), row('ok2', 2),
    row('issue', 3, { issue }), row('issueDone', 4, { issue, unloaded: true }), row('returned', 5, { returned: true }),
    row('pending', 6, { unloaded: true, verification: manual('MANUAL_PENDING') }), row('rejected', 7, { verification: manual('MANUAL_REJECTED') }),
    row('approved', 8, { unloaded: true, verification: manual('MANUAL_APPROVED') }), row('done', 9, { unloaded: true }),
  ])
  expect(ids(attention)).toStrictEqual(['issue', 'issueDone', 'returned', 'pending', 'rejected'])
  expect(waiting.map((entry) => ids(entry.rows))).toStrictEqual([['ok', 'ok2']])
  expect(ids(done)).toStrictEqual(['approved', 'done'])
})
