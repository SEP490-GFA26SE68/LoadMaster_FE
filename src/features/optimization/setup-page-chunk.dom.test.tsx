import { beforeEach, expect, test, vi } from 'vitest'

/** Thiết lập tối ưu có hai bản: nối máy chủ thì chỉ tải bản của máy chủ, không kéo theo form và bảng lần chạy của kho mẫu. */
const source = vi.hoisted(() => ({ backend: false }))
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => source.backend && feature === 'trips',
}))

beforeEach(() => {
  vi.resetModules()
  vi.doUnmock('./OptimizationSetupPage')
})

test('nối máy chủ: tải thẳng bản máy chủ, không tải màn kho mẫu', async () => {
  source.backend = true
  const sampleScreen = vi.fn(() => ({ OptimizationSetupPage: () => null }))
  vi.doMock('./OptimizationSetupPage', sampleScreen)
  const { loadOptimizationSetupPage } = await import('./setup-page-chunk')
  const { BackendOptimizationSetupRoute } = await import('./BackendOptimizationSetupPage')

  expect((await loadOptimizationSetupPage()).default).toBe(BackendOptimizationSetupRoute)
  expect(sampleScreen).not.toHaveBeenCalled()
})

test('kho mẫu: tải màn Thiết lập tối ưu của kho mẫu', async () => {
  source.backend = false
  const { loadOptimizationSetupPage } = await import('./setup-page-chunk')
  const { OptimizationSetupPage } = await import('./OptimizationSetupPage')

  expect((await loadOptimizationSetupPage()).default).toBe(OptimizationSetupPage)
})
