import { describe, expect, test, vi } from 'vitest'

import { lookupWarehouseRegion } from './region-lookup'

describe('lookupWarehouseRegion', () => {
  const area = { latitude: 12.24, longitude: 109.19 }
  test('returns the region and 2027 wage for Nha Trang', async () => {
    const result = { region: 'II', monthly: 5080000, effectiveFrom: '2027-01-01' }
    const request = vi.fn().mockResolvedValue(result)
    expect(await lookupWarehouseRegion(area, request)).toEqual(result)
    expect(request).toHaveBeenCalledExactlyOnceWith(area)
  })

  test('rejects invalid coordinates before making a request', async () => {
    const request = vi.fn()
    await expect(lookupWarehouseRegion({ ...area, latitude: NaN }, request)).rejects.toThrow(/coordinates/i)
    await expect(lookupWarehouseRegion({ ...area, longitude: 181 }, request)).rejects.toThrow(/coordinates/i)
    expect(request).not.toHaveBeenCalled()
  })

  test('propagates quota errors and rejects incomplete responses', async () => {
    const request = vi.fn().mockRejectedValueOnce(new Error('APIBox quota exceeded')).mockResolvedValue({ region: 'II' })
    await expect(lookupWarehouseRegion(area, request)).rejects.toThrow(/quota/)
    await expect(lookupWarehouseRegion(area, request)).rejects.toThrow(/invalid/)
  })
})
