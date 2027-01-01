import { expect, test } from 'vitest'
import { consecutiveOfStop, codeForStopPeer, remainingOfStop, sendCodeOf } from './scan-stop'

const stopOf = (item: { stop: number | null }) => item.stop

test('remainingOfStop giữ kiện cùng điểm, bỏ điểm khác', () => {
  const items = [{ id: 'a', stop: 2 }, { id: 'b', stop: 1 }, { id: 'c', stop: 2 }]
  expect(remainingOfStop(items, stopOf, 2).map((item) => item.id)).toEqual(['a', 'c'])
  expect(remainingOfStop(items, stopOf, 3)).toEqual([])
})

test('consecutiveOfStop chỉ lấy dải cùng điểm đứng đầu hàng chờ', () => {
  const pending = [{ id: 'a', stop: 3 }, { id: 'b', stop: 3 }, { id: 'c', stop: 1 }]
  expect(consecutiveOfStop(pending, stopOf, 3).map((item) => item.id)).toEqual(['a', 'b'])
  expect(consecutiveOfStop(pending, stopOf, 1)).toEqual([])
})

test('sendCodeOf: CODE chỉ mã hệ thống; QR chỉ token hoặc mã vạch', () => {
  const label = { qrToken: 'lm-qr', barcode: 'bar', packageCode: 'PKG-AP-0001' }
  expect(sendCodeOf(label, 'QR')).toBe('lm-qr')
  expect(sendCodeOf(label, 'CODE')).toBe('PKG-AP-0001')
  expect(sendCodeOf({ qrToken: null, barcode: 'bar', packageCode: null }, 'QR')).toBe('bar')
  expect(sendCodeOf({ qrToken: '  ', barcode: null, packageCode: null }, 'QR')).toBeUndefined()
  expect(sendCodeOf({ qrToken: 'lm-qr', barcode: 'bar', packageCode: null }, 'CODE')).toBeUndefined()
})

test('codeForStopPeer: kiện vừa quét giữ mã nhập; kiện còn lại không mượn mã đó', () => {
  const scanned = { id: 'a', qrToken: 'qr-a', barcode: 'bar-a', packageCode: 'PKG-A' }
  const peer = { id: 'b', qrToken: 'qr-b', barcode: 'bar-b', packageCode: 'PKG-B' }
  expect(codeForStopPeer(scanned, 'a', '  typed-a  ', 'CODE')).toBe('  typed-a  ')
  expect(codeForStopPeer(peer, 'a', 'typed-a', 'CODE')).toBe('PKG-B')
  expect(codeForStopPeer(peer, 'a', 'typed-a', 'QR')).toBe('qr-b')
  expect(codeForStopPeer({ id: 'c', qrToken: null, barcode: null, packageCode: null }, 'a', 'typed-a', 'CODE')).toBeUndefined()
})
