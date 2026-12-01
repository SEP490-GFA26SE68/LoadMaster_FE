import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { VehicleDetailPage } from './VehicleDetailPage'

// `HAS_WEBGL` của màn đọc lúc nạp module: giả lớp WebGL trước mọi import
vi.hoisted(() => vi.stubGlobal('WebGLRenderingContext', class {}))
vi.mock('@/features/auth/useCan', () => ({ useCan: () => () => false }))
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['fleet']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'fleet',
}))
// jsdom không có WebGL: khung 3D thay bằng một phần tử nói kiểu thân nó nhận
vi.mock('@/features/viewer3d/VehiclePreviewViewer', () => ({
  VehiclePreviewViewer: ({ vehicleBodyStyle }: { vehicleBodyStyle?: string }) => <p>{`dáng: ${vehicleBodyStyle ?? 'tự chọn'}`}</p>,
}))

const VEHICLE = {
  id: 7, name: 'Xe 1,9 tấn', licensePlate: '60C-111.22', vehicleTypeId: 3, vehicleTypeName: 'Tải nhẹ', companyId: 1,
  companyName: 'Long Bình', status: 'AVAILABLE',
}
const CONFIG = {
  vehicleId: 7, vehicleName: VEHICLE.name, licensePlate: VEHICLE.licensePlate, vehicleTypeId: 3, vehicleTypeName: 'Tải nhẹ',
  innerLength: 300, innerWidth: 170, innerHeight: 170, doorWidth: 160, doorHeight: 160, maxPayloadKg: 1900,
  frontAxleLimitKg: null, rearAxleLimitKg: null, maxCogOffsetRatio: 0.15,
  frontAxleX: null, rearAxleX: null, emptyFrontAxleLoadKg: null, emptyRearAxleLoadKg: null, obstacles: [],
}

beforeEach(() => connectApiAuth(async () => 'fixture'))
afterEach(() => { vi.unstubAllGlobals(); connectApiAuth(async () => null) })

function openDetail(bodyStyle: string | null | undefined) {
  const { calls } = stubBackend({
    'GET /api/vehicles/7': { body: envelope(VEHICLE) },
    'GET /api/vehicles/7/config': { body: envelope(bodyStyle === undefined ? CONFIG : { ...CONFIG, bodyStyle }) },
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  const router = createMemoryRouter([{ path: '/doi-xe/:vehicleId', element: <VehicleDetailPage /> }], { initialEntries: ['/doi-xe/7'] })
  render(<I18nProvider><QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider></I18nProvider>)
  return calls
}

test.each([
  ['kiểu thân của loại xe tới khung 3D', 'VAN_MID', 'dáng: VAN_MID'],
  ['máy chủ chưa khai thì khung tự chọn dáng', null, 'dáng: tự chọn'],
  ['máy chủ cũ không trả trường này', undefined, 'dáng: tự chọn'],
  ['kiểu lạ bị bỏ', 'TRUCK_UFO', 'dáng: tự chọn'],
])('%s', async (_, bodyStyle, text) => {
  const calls = openDetail(bodyStyle)
  expect(await screen.findByText(text)).toBeInTheDocument()
  // Đọc từ chính cấu hình xe, không gọi thêm
  expect(calls.map((call) => `${call.method} ${call.path}`).sort()).toStrictEqual(['GET /api/vehicles/7', 'GET /api/vehicles/7/config'])
})
