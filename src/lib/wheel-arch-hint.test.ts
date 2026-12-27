import { describe, expect, test } from 'vitest'
import { TRUCK_BODY_STYLES, VAN_BODY_STYLES } from '@/types/vehicle-body-style'
import { needsWheelArchHint } from './wheel-arch-hint'

describe('needsWheelArchHint', () => {
  test.each(VAN_BODY_STYLES)('xe %s chưa khai hốc bánh thì nhắc', (style) => {
    expect(needsWheelArchHint(style, [])).toBe(true)
    expect(needsWheelArchHint(style, [{ type: 'PARTITION' }, { type: 'OTHER' }])).toBe(true)
  })

  test('đã khai hốc bánh thì thôi nhắc', () => {
    expect(needsWheelArchHint('VAN_MID', [{ type: 'OTHER' }, { type: 'WHEEL_ARCH' }])).toBe(false)
  })

  test.each(TRUCK_BODY_STYLES)('thùng %s đặt trên khung sườn, không có hốc bánh trong khoang', (style) => {
    expect(needsWheelArchHint(style, [])).toBe(false)
  })

  test('chưa khai kiểu thân thì không nói gì về dáng khung 3D tự chọn', () => {
    expect(needsWheelArchHint(undefined, [])).toBe(false)
  })
})
