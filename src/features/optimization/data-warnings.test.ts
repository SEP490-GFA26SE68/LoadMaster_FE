import { expect, test } from 'vitest'

import { dataWarningsOf, packageCodeIndex, readDataWarnings, unseenWarnings } from './data-warnings'

test('giữ mã có câu, bỏ mã lạ và cảnh báo không có kiện, gộp mục trùng mã', () => {
  expect(dataWarningsOf([
    { code: 'PACKAGE_TYPE_MISSING', packageIds: ['4'] },
    { code: 'FUTURE_WARNING', packageIds: ['1'] },
    { code: 'PACKAGE_TYPE_MISSING', packageIds: ['3', 4, ' '] },
    { code: 'PACKAGE_TYPE_MISSING', packageIds: [] },
    { code: null, packageIds: ['9'] },
    {},
  ])).toEqual([
    { code: 'PACKAGE_TYPE_MISSING', packageIds: ['4', '3'] },
  ])
})

test('máy chủ cũ không trả cảnh báo là danh sách rỗng', () => {
  expect(dataWarningsOf(undefined)).toEqual([])
  expect(dataWarningsOf(null)).toEqual([])
})

test('thân chưa rõ dạng: sai dạng ở đâu thì bỏ ở đó, không ném lỗi', () => {
  for (const junk of [undefined, null, 'PACKAGE_TYPE_MISSING', {}, 3]) expect(readDataWarnings(junk)).toEqual([])
  expect(readDataWarnings([
    null, 'x', { code: 7, packageIds: [1] }, { code: 'PACKAGE_TYPE_MISSING', packageIds: '12' },
    { code: 'PACKAGE_TYPE_MISSING', packageIds: [12, '13', null, {}] },
  ])).toEqual([{ code: 'PACKAGE_TYPE_MISSING', packageIds: ['12', '13'] }])
})

test('cảnh báo màn đã nói thì không nhắc lại; có thêm kiện thì nói', () => {
  const shown = [{ code: 'PACKAGE_TYPE_MISSING', packageIds: ['1', '2'] }] as const
  expect(unseenWarnings(shown, shown)).toEqual([])
  expect(unseenWarnings([{ code: 'PACKAGE_TYPE_MISSING', packageIds: ['2'] }], shown)).toEqual([])
  const more = [{ code: 'PACKAGE_TYPE_MISSING', packageIds: ['2', '3'] }] as const
  expect(unseenWarnings(more, shown)).toEqual(more)
  expect(unseenWarnings(shown, [])).toEqual(shown)
})

test('bảng mã kiện lấy từ chỗ xếp và kiện chưa xếp, bỏ mã chỉ là mã số', () => {
  const index = packageCodeIndex([
    { placements: [{ packageId: '70', code: 'KT-A-001' }, { packageId: '72', code: '72' }], unplaced: [{ packageId: '71', code: 'KT-A-002' }] },
    { placements: [{ packageId: '70', code: 'KT-A-001' }], unplaced: [] },
  ])
  expect([...index]).toEqual([['70', 'KT-A-001'], ['71', 'KT-A-002']])
})
