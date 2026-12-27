import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { createMockDb } from '@/lib/mock-db'
import { DriverNavigation } from './DriverNavigation'

/** Dòng chỉ đường chỉ nói quãng còn lại khi biết xe đang ở đâu, và chỉ nói rẽ hướng nào khi tuyến có bước chỉ đường. */
afterEach(() => {
  cleanup() // thôi theo dõi vị trí trước khi trả navigator thật
  vi.unstubAllGlobals()
})

async function open(position?: { latitude: number; longitude: number }) {
  if (position) {
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: { watchPosition: (done: PositionCallback) => { done({ coords: position } as GeolocationPosition); return 1 }, clearWatch: () => undefined },
    })
  }
  const trip = await createMockDb().getTrip('TRIP-2026-0914')
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider><DriverNavigation trip={trip} stopNumber={1} stopName="Kho lạnh An Phát" arrived={false} /></I18nProvider>
    </QueryClientProvider>,
  )
}

test('chưa có vị trí xe: chỉ nói đi tới điểm nào, không "Còn 0 m · Đi thẳng"', async () => {
  await open()
  expect(screen.getByText('Đi tới Kho lạnh An Phát')).toBeInTheDocument()
  expect(screen.queryByText(/Còn 0 m/)).not.toBeInTheDocument()
})

test('có vị trí xe mà tuyến không có bước chỉ đường: quãng còn lại, không bịa hướng "Đi thẳng"', async () => {
  await open({ latitude: 10.9, longitude: 106.9 })
  expect(screen.getByText(/^Còn [\d.,]+ km · Đi tới Kho lạnh An Phát$/)).toBeInTheDocument()
})
