import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { LocationHistory } from './LocationHistory'

const history = vi.hoisted(() => ({ data: [] as unknown[] }))
vi.mock('./useMonitoringQuery', () => ({ useLocationHistoryQuery: () => history }))

const point = (index: number, over: object = {}) => ({
  lat: 10.8 + index * 0.001,
  lng: 106.7,
  speedKmh: 30 + index,
  heading: 90,
  recordedAt: `2026-10-18T09:0${index}:00.000Z`,
  source: 'GPS',
  ...over,
})
beforeEach(() => {
  history.data = Array.from({ length: 7 }, (_, index) => point(index))
})

test('lịch sử vị trí hiện sáu điểm mới nhất mỗi trang; trang sau hiện điểm cũ hơn', async () => {
  const user = userEvent.setup()
  render(<I18nProvider><LocationHistory tripId="TRIP-A" /></I18nProvider>)
  const table = screen.getByRole('table', { name: 'Các điểm gần nhất, mới nhất trước.' })
  expect(within(table).getAllByRole('row')).toHaveLength(7)
  expect(table).toHaveTextContent('16:06')
  expect(table).not.toHaveTextContent('16:00')
  expect(screen.getByText('1–6 / 7')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Trang sau' }))
  expect(within(table).getAllByRole('row')).toHaveLength(2)
  expect(table).toHaveTextContent('16:00')
  expect(table).not.toHaveTextContent('16:06')
  expect(screen.getByText('7–7 / 7')).toBeInTheDocument()
})

test('xe đứng yên nhiều điểm liền nhau là một dòng "Dừng từ"; nguồn vị trí nói một lần ở đầu thẻ', () => {
  const standing = { lat: 10.9, lng: 106.8, speedKmh: 0 }
  history.data = [point(0), point(1, standing), point(2, standing), point(3, standing), point(4)]
  render(<I18nProvider><LocationHistory tripId="TRIP-A" /></I18nProvider>)
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1)
  expect(rows).toHaveLength(3)
  expect(rows[0]).toHaveTextContent(/^16:0434 km\/h/)
  expect(rows[1]).toHaveTextContent(/^16:03Dừng từ 16:01/)
  expect(rows[2]).toHaveTextContent(/^16:0030 km\/h/)
  expect(screen.getByText('5 điểm vị trí')).toBeInTheDocument()
  expect(screen.getAllByText('GPS')).toHaveLength(1)
})

test('điểm tốc độ 0 mà xe đã sang chỗ khác không bị gộp; hai nguồn lẫn nhau thì mỗi dòng nói nguồn của mình', () => {
  history.data = [point(0, { speedKmh: 0 }), point(5, { speedKmh: 0, source: 'SIMULATED' })]
  render(<I18nProvider><LocationHistory tripId="TRIP-A" /></I18nProvider>)
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1)
  expect(rows).toHaveLength(2)
  expect(rows[0]).toHaveTextContent(/^16:05Đang dừng.*Mô phỏng$/)
  expect(rows[1]).toHaveTextContent(/^16:00Đang dừng.*GPS$/)
})
