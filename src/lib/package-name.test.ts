import { expect, test } from 'vitest'
import { ownPackageName, packageText } from './package-name'

test('kiện có tên riêng: hiện tên cạnh mã', () => {
  expect(ownPackageName('LB-0001', ' Thùng nước ')).toBe('Thùng nước')
  expect(packageText('LB-0001', 'Thùng nước')).toBe('LB-0001 · Thùng nước')
})

test('kiện không có tên riêng (tên trống hay chính là mã): chỉ nói mã một lần', () => {
  for (const name of ['', '  ', undefined, null, 'LB-0001', ' lb-0001 ']) {
    expect(ownPackageName('LB-0001', name)).toBeNull()
    expect(packageText('LB-0001', name)).toBe('LB-0001')
  }
})

test('chưa có mã trên nhãn: tên vẫn hiện', () => {
  expect(ownPackageName(null, 'Thùng nước')).toBe('Thùng nước')
})
