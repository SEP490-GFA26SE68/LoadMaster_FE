import { onlineManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { refreshAfterAssign, useAssignBackendRequirementMutation } from './useBackendTripQuery'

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

/**
 * Làm mới danh sách yêu cầu giao và các truy vấn của chuyến sau khi một yêu cầu vào chuyến. Mặc định (hộp "Thêm yêu cầu giao") ngay trong chính lời gọi
 * và **chờ tải xong** — hộp đóng khi màn đã thấy dữ liệu mới. Thẻ của Lumo gửi nhiều yêu cầu liền nhau thì không chờ màn tải lại giữa các yêu cầu: nó tắt
 * việc làm mới ở từng lời gọi (`refresh: false`) và gọi `refreshAfterAssign` một lần sau yêu cầu cuối.
 */
function renderWithLists(options?: { refresh?: boolean }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const reload = { loads: 0, release: () => {} }
  const held = new Promise<unknown[]>((resolve) => { reload.release = () => resolve([]) })
  const view = renderHook(() => {
    // Danh sách yêu cầu giao đang mở trên màn: lần tải đầu trả ngay, mọi lần tải lại bị giữ tới `release`
    useQuery({
      queryKey: ['requirements', 'list'],
      queryFn: () => {
        reload.loads += 1
        return reload.loads === 1 ? Promise.resolve([]) : held
      },
    })
    return useAssignBackendRequirementMutation('14', options)
  }, { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> })
  return { client, reload, ...view }
}

const ASSIGN_31 = { 'POST /api/trips/14/delivery-requirements/31': { body: envelope({ id: 31 }) } }
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)))

test('by default the call waits for the open lists to reload, and marks both the requirements and the trips old', async () => {
  stubBackend(ASSIGN_31)
  const { client, reload, result } = renderWithLists()
  await waitFor(() => expect(reload.loads).toBe(1))
  client.setQueryData(['trips', '14', 'backend-header'], {})
  let settled = false

  act(() => {
    void result.current.mutateAsync('31').then(() => { settled = true })
  })
  await waitFor(() => expect(reload.loads).toBe(2))
  await settle()

  expect(settled).toBe(false)
  expect(client.getQueryState(['trips', '14', 'backend-header'])?.isInvalidated).toBe(true)
  reload.release()
  await waitFor(() => expect(settled).toBe(true))
})

test('with refresh: false the call is done as soon as the server answers: no reload, nothing marked old', async () => {
  const { calls } = stubBackend(ASSIGN_31)
  const { client, reload, result } = renderWithLists({ refresh: false })
  await waitFor(() => expect(reload.loads).toBe(1))
  client.setQueryData(['trips', '14', 'backend-header'], {})

  await act(async () => {
    await result.current.mutateAsync('31')
  })
  await settle()

  expect(calls.map((call) => `${call.method} ${call.path}`)).toStrictEqual(['POST /api/trips/14/delivery-requirements/31'])
  expect(reload.loads).toBe(1)
  expect(client.getQueryState(['requirements', 'list'])?.isInvalidated).toBe(false)
  expect(client.getQueryState(['trips', '14', 'backend-header'])?.isInvalidated).toBe(false)
})

test('with refresh: false it still does not wait for the network: offline fails with NETWORK_ERROR at once, one attempt', async () => {
  onlineManager.setOnline(false)
  const attempts: string[] = []
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    attempts.push(String(args[0]))
    throw new TypeError('Failed to fetch')
  })
  const { result } = renderWithLists({ refresh: false })
  let failure: unknown

  act(() => {
    result.current.mutateAsync('31').catch((error: unknown) => {
      failure = error
    })
  })

  await waitFor(() => expect(failure).toBeInstanceOf(ApiError), { timeout: 4000 })
  expect((failure as ApiError).code).toBe('NETWORK_ERROR')
  expect(attempts).toStrictEqual(['http://be.test/api/trips/14/delivery-requirements/31'])
})

test('refreshAfterAssign marks the requirements and the trips old at once, and its promise is the reload', async () => {
  const { client, reload } = renderWithLists()
  await waitFor(() => expect(reload.loads).toBe(1))
  client.setQueryData(['trips', '14', 'backend-header'], {})
  let reloaded = false

  const refresh = refreshAfterAssign(client).then(() => { reloaded = true })

  // đánh dấu cũ là việc đồng bộ: màn mở ngay sau đó thấy dữ liệu cũ là cũ
  expect(client.getQueryState(['requirements', 'list'])?.isInvalidated).toBe(true)
  expect(client.getQueryState(['trips', '14', 'backend-header'])?.isInvalidated).toBe(true)
  await settle()
  expect(reloaded).toBe(false)
  reload.release()
  await refresh
  expect(reloaded).toBe(true)
})
