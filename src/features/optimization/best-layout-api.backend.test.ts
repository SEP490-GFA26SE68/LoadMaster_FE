import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { fetchBestLayout } from './best-layout-api'

/** Cách xếp tốt nhất đang có của một lần chạy: đọc riêng khi số thứ tự đổi, sai dạng thì coi như không có. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const ROUTE = 'GET /api/trips/optimization-jobs/job-9/best-layout'

test('đọc cách xếp thật: 0,1 cm của máy chủ thành cm', async () => {
  const backend = stubBackend({ [ROUTE]: { body: envelope({ layoutSeq: 2, boxes: [[0, 0, 0, 6000, 4000, 4000, 1], [6000, 0, 0, 1205, 4000, 4000, 2]] }) } })
  await expect(fetchBestLayout('job-9')).resolves.toEqual({
    boxes: [
      { x: 0, y: 0, z: 0, length: 600, width: 400, height: 400, stop: 1 },
      { x: 600, y: 0, z: 0, length: 120.5, width: 400, height: 400, stop: 2 },
    ],
    usedLengthCm: 720.5,
  })
  expect(backend.calls.map((call) => `${call.method} ${call.path}`)).toEqual([ROUTE])
})

test.each([
  ['gói đã bị dọn khi lưu kết quả', null],
  ['không có kiện', { layoutSeq: 2, boxes: [] }],
  ['sai dạng', { layoutSeq: 2, boxes: [['a']] }],
])('%s: không có cách xếp để vẽ', async (_, data) => {
  stubBackend({ [ROUTE]: { body: envelope(data) } })
  await expect(fetchBestLayout('job-9')).resolves.toBeNull()
})

test('máy chủ chưa có đường này: báo lỗi cho nơi gọi, không vẽ gì', async () => {
  stubBackend({ [ROUTE]: { status: 404, body: { success: false, message: 'Not found' } } })
  await expect(fetchBestLayout('job-9')).rejects.toMatchObject({ status: 404 })
})
