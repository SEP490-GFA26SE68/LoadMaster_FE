import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { serverStopEtas, serverStopRows } from './server-stop-rows'
import { ServerStopList } from './ServerStopList'
import type { TripStopApiResponse } from './trips-backend-api'

/**
 * Danh sách điểm giao của Chi tiết chuyến máy chủ: mỗi điểm một dòng, một lần. Chỉ điểm trễ / sát hạn, giao hỏng, bị bỏ qua mới có chip
 * màu; giá trị bình thường là chữ thường.
 */
const STOP = {
  id: 1, stopSequence: 1, stopName: 'Kho Biên Hoà', address: '1 Quốc lộ 1A', status: 'PENDING', deliveryRequirementId: 9,
  plannedArrival: '2026-12-27T09:00:00', actualArrival: null, deadline: '2026-12-27T10:00:00', latitude: 10.9, longitude: 106.8,
} as TripStopApiResponse

const chips = () => document.querySelectorAll('[class*="bg-badge-"]')

function show(stops: readonly TripStopApiResponse[], props: Partial<Parameters<typeof ServerStopList>[0]> = {}) {
  const rows = serverStopRows(stops, 'Điểm chưa có tên')
  render(
    <I18nProvider>
      <ServerStopList stops={rows} server={stops} etas={serverStopEtas(stops)} departureDay="27/12" underway {...props} />
    </I18nProvider>,
  )
  return screen.getAllByRole('listitem').slice(1)
}

test('điểm kịp hạn, chờ giao là chữ thường: không chip màu nào', () => {
  const [row] = show([STOP])
  expect(row).toHaveTextContent('Dự kiến đến 09:00 27/12')
  expect(row).toHaveTextContent('Kịp hạn')
  expect(within(row!).getByText('Chờ giao').className).not.toMatch(/bg-|border/)
  expect(within(row!).getByText('hạn 10:00')).toBeInTheDocument()
  expect(chips()).toHaveLength(0)
})

test('chỉ điểm trễ hạn mang chip đỏ', () => {
  show([{ ...STOP, plannedArrival: '2026-12-27T11:00:00' }, { ...STOP, id: 2, stopSequence: 2 }])
  expect(chips()).toHaveLength(1)
  expect(chips()[0]).toHaveTextContent('Trễ hạn dự kiến')
  expect(chips()[0]!.className).toMatch(/bg-badge-danger-bg/)
})

test('điểm giao không được mang chip đỏ, điểm bị bỏ qua mang chip hổ phách; xe đến trễ thì nói theo giờ đến thật', () => {
  const [failed, skipped, late] = show([
    { ...STOP, status: 'FAILED', actualArrival: '2026-12-27T09:10:00' },
    { ...STOP, id: 2, stopSequence: 2, status: 'SKIPPED' },
    { ...STOP, id: 3, stopSequence: 3, status: 'DELIVERED', actualArrival: '2026-12-27T10:20:00' },
  ])
  expect(failed!.querySelector('.bg-badge-danger-bg')).toHaveTextContent('Giao thất bại')
  expect(skipped!.querySelector('.bg-badge-warning-bg')).toHaveTextContent('Đã bỏ qua')
  expect(late).toHaveTextContent('Xe đến lúc 10:20 27/12')
  expect(late!.querySelector('.bg-badge-danger-bg')).toHaveTextContent('Đến trễ hạn')
})

test('địa chỉ trùng tên thì không lặp lại; khác tên thì hiện một lần', () => {
  const [same, other] = show([{ ...STOP, stopName: 'Kho Tân Vạn', address: ' kho tân vạn ' }, { ...STOP, id: 2, stopSequence: 2 }])
  expect(within(same!).queryByText(/^\s*kho tân vạn\s*$/)).toBeNull()
  expect(within(other!).getByText('1 Quốc lộ 1A')).toBeInTheDocument()
})

test('điểm chưa có giờ thì không vẽ giờ nào, chưa có toạ độ thì nói; chuyến chưa chạy không ghi "Chờ giao"', () => {
  const [row] = show([{ ...STOP, plannedArrival: null, latitude: null, longitude: null }], { underway: false, flagMissingCoordinates: true })
  expect(row).not.toHaveTextContent('Dự kiến đến')
  expect(within(row!).getByText('Chưa có toạ độ')).toBeInTheDocument()
  expect(within(row!).queryByText('Chờ giao')).toBeNull()
})

test('danh sách dọc: kéo bằng mũi tên lên xuống, nút dời giữ tiêu điểm sau khi điểm đổi chỗ', async () => {
  const user = userEvent.setup()
  const onReorder = vi.fn()
  const server = [STOP, { ...STOP, id: 2, stopSequence: 2, stopName: 'Kho Dĩ An' }]
  function Editable() {
    const [flipped, setFlipped] = useState(false)
    const rows = serverStopRows(server, '')
    return <ServerStopList stops={(flipped ? [rows[1]!, rows[0]!] : rows).map((row, index) => ({ ...row, number: index + 1 }))} server={server} readOnly={false} onReorder={onReorder} onMove={() => setFlipped((now) => !now)} />
  }
  render(<I18nProvider><Editable /></I18nProvider>)
  expect(document.body).toHaveTextContent('dùng mũi tên lên xuống để dời')
  const down = screen.getByRole('button', { name: 'Đưa Kho Biên Hoà ra sau' })
  down.focus()
  await user.keyboard('{Enter}')
  // Hết chỗ để đưa ra sau: tiêu điểm sang nút bên kia của đúng điểm đó
  expect(screen.getByRole('button', { name: 'Đưa Kho Biên Hoà lên trước' })).toHaveFocus()
})

test('chỉ xem thì không có tay kéo hay nút dời', () => {
  show([STOP, { ...STOP, id: 2, stopSequence: 2 }])
  expect(screen.queryAllByRole('button')).toHaveLength(0)
})
