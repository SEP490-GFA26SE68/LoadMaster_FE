import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import type { LiveMonitoring, MonitoringTrip } from './monitoring-api'
import { MonitoringTripList } from './MonitoringTripList'

const trip = (tripId: string): MonitoringTrip => ({
  tripId,
  name: tripId,
  vehicleName: `Xe ${tripId}`,
  driverName: 'Tài xế A',
  depot: { name: 'Kho', lat: 10.9, lng: 106.8 },
  stops: [{ id: `${tripId}-1`, number: 1, name: 'Điểm 1' }],
})

const TRIPS = [trip('TRIP-A'), trip('TRIP-B'), trip('TRIP-C')]

function List({ trips = TRIPS, selected = 'TRIP-A', live }: { trips?: MonitoringTrip[]; selected?: string | null; live?: LiveMonitoring }) {
  const [selectedId, setSelectedId] = useState(selected)
  return (
    <I18nProvider>
      <MonitoringTripList
        liveOf={() => live}
        visible={trips}
        counts={{ late: 0, incidents: 0 }}
        filter={{ late: false, incidents: false }}
        onToggle={() => {}}
        onClear={() => {}}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
    </I18nProvider>
  )
}

test('khung chuyến cạnh bản đồ hiện hai dòng mỗi trang; trang sau hiện chuyến còn lại', async () => {
  const user = userEvent.setup()
  render(<List />)
  const list = screen.getByRole('list', { name: 'Chuyến đang vận chuyển' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(2)
  expect(list).toHaveTextContent('TRIP-A')
  expect(list).toHaveTextContent('TRIP-B')
  expect(list).not.toHaveTextContent('TRIP-C')
  expect(screen.getByText('1–2 / 3')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Trang sau' }))
  expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  expect(list).toHaveTextContent('TRIP-C')
  expect(list).not.toHaveTextContent('TRIP-A')
  expect(screen.getByText('3–3 / 3')).toBeInTheDocument()
})

test('chọn chuyến ở trang sau thì danh sách nhảy tới trang đó', async () => {
  render(<List selected="TRIP-C" />)
  const list = screen.getByRole('list', { name: 'Chuyến đang vận chuyển' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  expect(list).toHaveTextContent('TRIP-C')
})

test('hai chuyến thì không hiện phân trang', () => {
  render(<List trips={[trip('TRIP-A'), trip('TRIP-B')]} />)
  expect(screen.queryByRole('navigation', { name: 'Trang danh sách chuyến' })).toBeNull()
  expect(within(screen.getByRole('list', { name: 'Chuyến đang vận chuyển' })).getAllByRole('listitem')).toHaveLength(2)
})

test('công tắc lọc không có chuyến nào thì chỉ có tên, không kèm số 0', () => {
  render(<List />)
  expect(screen.getByRole('button', { name: 'Có nguy cơ trễ' })).toHaveTextContent(/^Có nguy cơ trễ\s*$/)
  expect(screen.getByRole('button', { name: 'Có sự cố' })).toBeInTheDocument()
})

const live = (deadlineStatus: 'OK' | 'AT_RISK' | 'MISSED', status?: 'OPEN' | 'RESOLVED'): LiveMonitoring => ({
  tripId: 'TRIP-A',
  location: null,
  stops: [{ stopId: 'TRIP-A-1', number: 1, eta: '2026-09-14T05:00:00.000Z', deadlineStatus }],
  alerts: [],
  exceptions: status === undefined ? [] : [{ id: 'EXC-001', tripId: 'TRIP-A', type: 'TRAFFIC', description: 'Kẹt xe', delayMinutes: 20, status, reportedAt: '2026-09-14T04:00:00.000Z', reportedBy: null }],
  refreshMs: null,
  isMockResult: true,
})

test.each([
  { name: 'kịp hạn thì không nói gì', value: live('OK'), shown: null },
  { name: 'sự cố đã xử lý không còn là việc cần làm', value: live('OK', 'RESOLVED'), shown: null },
  { name: 'sát hạn', value: live('AT_RISK'), shown: 'Sát hạn' },
  { name: 'trễ hạn', value: live('MISSED', 'RESOLVED'), shown: 'Trễ hạn dự kiến' },
  { name: 'sự cố đứng trước trễ hạn', value: live('MISSED', 'OPEN'), shown: '1 sự cố' },
])('dòng chuyến có tối đa một chip: $name', ({ value, shown }) => {
  render(<List trips={[TRIPS[0]!]} live={value} />)
  const row = screen.getByRole('listitem')
  const chips = ['Kịp hạn', 'Sát hạn', 'Trễ hạn dự kiến', '1 sự cố'].filter((label) => row.textContent?.includes(label))
  expect(chips).toStrictEqual(shown === null ? [] : [shown])
})
