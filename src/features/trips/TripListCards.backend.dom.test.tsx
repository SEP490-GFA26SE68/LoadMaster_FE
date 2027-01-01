import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { dispatcherListResponse } from '@/test/dispatcher-list-fixture'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { signedInAs } from '@/test/signed-in'
import { BackendTripListPage } from './BackendTripListPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['trips', 'fleet']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: () => true,
}))

let media: MatchMediaControl
let calls: URL[]
beforeEach(() => {
  media = installMatchMedia({ '(max-width: 767.98px)': true })
  calls = []
  connectApiAuth(async () => 'fixture')
  signedInAs('dispatcher')
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input)
    calls.push(url)
    return Response.json(dispatcherListResponse(url))
  }))
})
afterEach(() => {
  media.restore()
  vi.unstubAllGlobals()
})

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <I18nProvider>
      <AuthProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/chuyen']}><BackendTripListPage /></MemoryRouter>
        </QueryClientProvider>
      </AuthProvider>
    </I18nProvider>,
  )
  return userEvent.setup()
}

const tripCalls = () => calls.filter((url) => url.pathname === '/api/trips')

test('server trips are cards below 768 px and a card leaves out what the server did not send', async () => {
  renderList()
  const card = (await screen.findByRole('link', { name: 'TRIP-0' })).closest('li')
  if (!card) throw new Error('Không thấy thẻ của TRIP-0')
  expect(screen.queryByRole('table')).toBeNull()
  expect(within(card).getByRole('heading', { level: 3, name: 'Trip 0' })).toBeInTheDocument()
  expect(card).toHaveTextContent('Nháp')
  expect(card).toHaveTextContent('Vehicle 1')
  expect(card).toHaveTextContent('Chưa gán tài xế')
  // Máy chủ không trả số kiện, số điểm giao và lấp đầy: không số 0, không dấu gạch, không nhãn trống
  expect(card).not.toHaveTextContent('—')
  expect(card).not.toHaveTextContent(/kiện|điểm|Lấp đầy|Chưa tối ưu/)
  expect(screen.getByRole('region', { name: /12\/11/ })).toContainElement(card)
})

test('sorting the cards asks the server, only by the fields it can sort', async () => {
  const user = renderList()
  await screen.findByRole('link', { name: 'TRIP-0' })
  await user.click(screen.getByRole('combobox', { name: 'Sắp theo' }))
  expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toStrictEqual(['Ngày chạy', 'Tuyến', 'Mã chuyến'])
  await user.click(screen.getByRole('option', { name: 'Tuyến' }))
  await waitFor(() => expect(tripCalls().at(-1)?.searchParams.get('sortBy')).toBe('tripName'))
  expect(tripCalls().at(-1)?.searchParams.get('sortDir')).toBe('asc')
})
