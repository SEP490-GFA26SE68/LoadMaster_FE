import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { useAssignBackendRequirementMutation } from './useBackendTripQuery'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: () => true,
}))

/**
 * Đưa yêu cầu giao vào chuyến (`POST /api/trips/{chuyến}/delivery-requirements/{yêu cầu}`) — dùng chung bởi hộp "Thêm yêu cầu giao" của màn chuyến
 * và thẻ đề xuất của Lumo. Mất mạng thì phải báo `NETWORK_ERROR` ngay (nói bằng câu của app), không treo ở trạng thái "đang chờ có mạng" của TanStack
 * Query (`networkMode: 'online'` mặc định giữ lời gọi lại, nên nút xoay mãi và thẻ đứng ở "Đang đưa vào chuyến…").
 */
function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeEach(() => {
  onlineManager.setOnline(true)
})

afterEach(() => {
  onlineManager.setOnline(true)
  vi.unstubAllGlobals()
})

test('offline: the assignment is tried and fails with NETWORK_ERROR at once, instead of waiting for the network', async () => {
  onlineManager.setOnline(false)
  const attempts: string[] = []
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    attempts.push(String(args[0]))
    throw new TypeError('Failed to fetch')
  })
  const { result } = renderHook(() => useAssignBackendRequirementMutation('14'), { wrapper })
  let failure: unknown

  act(() => {
    result.current.mutateAsync('31').catch((error: unknown) => {
      failure = error
    })
  })

  await waitFor(() => expect(failure).toBeInstanceOf(ApiError), { timeout: 4000 })
  expect((failure as ApiError).code).toBe('NETWORK_ERROR')
  expect(attempts).toStrictEqual(['http://be.test/api/trips/14/delivery-requirements/31'])
  expect(result.current.isPaused).toBe(false)
})

test('online it still works as before: one POST, then the lists are refreshed', async () => {
  const { calls } = stubBackend({ 'POST /api/trips/14/delivery-requirements/31': { body: envelope({ id: 31 }) } })
  const { result } = renderHook(() => useAssignBackendRequirementMutation('14'), { wrapper })

  await act(async () => {
    await result.current.mutateAsync('31')
  })

  expect(calls.map((call) => `${call.method} ${call.path}`)).toStrictEqual(['POST /api/trips/14/delivery-requirements/31'])
})
