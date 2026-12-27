import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { createFormatter } from '@/lib/format'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { twoCartonRequest, twoCartonResult, twoCartonTrip } from '@/test/mock-db-samples'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { PlanComparisonPage } from './PlanComparisonPage'

/**
 * Seam kiểm thử là kho dùng chung (`@/lib/mock-db`) → `trips-api.ts` → hook → màn hình, không giả lập module nào:
 * số trên màn phải truy về đúng revision đã lưu (tiêu chí nghiệm thu LM-051).
 */
const SEED_TRIP = 'TRIP-2026-0914'
const vi = createFormatter('vi-VN')

function renderPage(tripId: string, role: Role = 'dispatcher') {
  signedInAs(role)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <I18nProvider>
      <AuthProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[`/chuyen/${tripId}/so-sanh`]}>
            <Routes>
              <Route path="/chuyen/:tripId/so-sanh" element={<PlanComparisonPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </AuthProvider>
    </I18nProvider>,
  )
}

const renderComparison = (tripId: string) => renderPage(tripId).container

/** Bản đã duyệt của chuyến seed và bản nguồn của nó — phương án C của lần chạy ba ứng viên (FE-5b-05). */
async function seedPair() {
  const revisions = await getMockDb().listRevisions(SEED_TRIP)
  const approved = revisions.find((revision) => revision.approvedAt !== undefined)
  const source = revisions.find((revision) => revision.id === approved?.sourceRevisionId)
  if (!source || !approved) throw new Error('Seed phải có revision nguồn và revision đã duyệt')
  return { source, approved }
}

/** Nút hoặc link mang lớp nền primary của `Button` — màn chỉ được có đúng một (AGENTS.md mục 5). */
function primaryActions(container: HTMLElement) {
  return container.querySelectorAll('a.text-on-primary, button.text-on-primary')
}

/** Tên truy cập của nút chọn một bản lưu: tên phương án và lúc tạo hoặc lúc duyệt — không có mã bản. */
const pickName = (plan: string, revision: { createdAt: string; approvedAt?: string }) =>
  `${plan}, ${revision.approvedAt ? 'Duyệt' : 'Tạo'} lúc ${vi.time(revision.approvedAt ?? revision.createdAt)} ${vi.date(revision.approvedAt ?? revision.createdAt)}`

const cell = (key: string, revisionId: string) =>
  document.querySelector<HTMLElement>(`[data-plan-metrics] [data-metric="${key}"] [data-plan="${revisionId}"]`)

test('các bản đã lưu của chuyến seed: chọn bằng tên phương án, bảng nói chỗ khác nhau, một nút primary', async () => {
  const { source, approved } = await seedPair()
  const container = renderComparison(SEED_TRIP)
  const [sourceName, approvedName] = [pickName('Phương án B', source), pickName('Phương án B', approved)]

  await screen.findByRole('radio', { name: approvedName })
  // Dải trời V2.3: đường dẫn về chuyến, chip trạng thái chuyến và dòng tuyến · số bản · xe đọc từ kho
  const trip = await getMockDb().getTrip(SEED_TRIP)
  const crumbs = screen.getByRole('navigation', { name: 'Vị trí trang' })
  expect(within(crumbs).getByRole('link', { name: SEED_TRIP })).toHaveAttribute('href', `/chuyen/${SEED_TRIP}`)
  const hero = screen.getByRole('heading', { level: 1, name: 'So sánh phương án' }).closest('header')
  if (!hero) throw new Error('Tiêu đề phải nằm trong header')
  expect(await within(hero).findByText('Đã lập kế hoạch')).toBeInTheDocument()
  expect(within(hero).getByText('Đã duyệt')).toBeInTheDocument()
  expect(within(hero).getByText(trip.name)).toBeInTheDocument()
  expect(within(hero).getByText('4 phương án đã lưu')).toBeInTheDocument()

  // Bốn bản: ba phương án của lần chạy seed và bản duyệt dựng từ phương án B. Chỉ bản duyệt có chip; không mã bản nào ngoài phần gập
  expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label')?.split(',')[0])).toStrictEqual(['Phương án A', 'Phương án B', 'Phương án C', 'Phương án B'])
  const picks = [...container.querySelectorAll<HTMLElement>('[data-revision]')]
  expect(picks.map((pick) => within(pick).queryByText('Đã duyệt') !== null)).toStrictEqual([false, false, false, true])
  const picker = within(screen.getByRole('region', { name: 'Phương án đã lưu' }))
  expect(picker.getByText('MOCK RESULT')).toBeInTheDocument()
  expect(container.textContent).not.toMatch(/REV-\d|0 ms/)
  expect(screen.queryByText('Lỗi thời')).not.toBeInTheDocument()

  // Bảng chỉ số: bản duyệt giữ nguyên chỗ xếp của phương án B nên không có cột lặp; số khớp revision
  expect(cell('usedLength', 'REV-001-A')).toHaveTextContent('670 cm')
  expect(cell('usedLength', source.id)).toHaveTextContent('690 cm')
  expect(cell('usedLength', approved.id)).toBeNull()
  // Số seed kiểm bằng máy: 16.552.000 / 40.608.000 cm³ = 40,76%; 5.844 / 9.500 kg = 61,52%; 132 kiện
  expect([cell('volumeFill', source.id)?.textContent, cell('weightFill', source.id)?.textContent, cell('packed', source.id)?.textContent])
    .toStrictEqual([vi.percent(source.result.metrics.volumeUtilizationPercent), vi.percent(source.result.metrics.payloadUtilizationPercent), '132 / 132'])
  expect(cell('volumeFill', source.id)).toHaveTextContent('40,8%')
  expect(cell('weightFill', source.id)).toHaveTextContent('61,5%')
  expect(screen.getByText('Bản đã duyệt có cùng chỉ số với phương án gốc nên không có cột riêng.')).toBeInTheDocument()

  // Mặc định chọn bản đã duyệt; chọn bản nguồn thì hành động chính đổi theo, vẫn chỉ một nút primary
  const open = () => screen.getByRole('link', { name: 'Mở trong 3D' })
  expect(screen.getByRole('radio', { name: approvedName })).toBeChecked()
  expect(open()).toHaveAttribute('href', `/chuyen/${SEED_TRIP}/phuong-an?revision=${encodeURIComponent(approved.id)}`)
  expect(primaryActions(container)).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Chạy thêm phương án' })).toHaveAttribute('href', `/chuyen/${SEED_TRIP}/toi-uu`)

  await userEvent.setup().click(screen.getByRole('radio', { name: sourceName }))
  expect(screen.getByRole('radio', { name: sourceName })).toBeChecked()
  expect(screen.getByRole('radio', { name: approvedName })).not.toBeChecked()
  expect(screen.getByText(`Đang chọn: ${sourceName}`)).toBeInTheDocument()
  expect(open()).toHaveAttribute('href', `/chuyen/${SEED_TRIP}/phuong-an?revision=${encodeURIComponent(source.id)}`)
  expect(primaryActions(container)).toHaveLength(1)
})

test('người xem không chạy được tối ưu (quản lý công ty) vẫn mở được phương án nhưng không có lối "Chạy thêm phương án"', async () => {
  const { container } = renderPage(SEED_TRIP, 'companyManager')
  expect(await screen.findByRole('link', { name: 'Mở trong 3D' })).toBeInTheDocument()
  expect(container.querySelector(`a[href="/chuyen/${SEED_TRIP}/toi-uu"]`)).toBeNull()
})

test('thiết lập nằm trong phần gập, mỗi lần chạy một nhóm; lần chạy khác thiết lập thì phần đó mở sẵn', async () => {
  const { unmount } = renderPage(SEED_TRIP)
  const toggle = await screen.findByRole('button', { name: 'Thiết lập đã chạy' })
  const settings = () => document.querySelector<HTMLElement>('[data-run-settings]')
  expect(settings()).not.toBeVisible()
  await userEvent.setup().click(toggle)
  expect(settings()).toBeVisible()
  const values = (name: string) => [...(settings()?.querySelectorAll(`[data-run-row="${name}"] dd`) ?? [])].map((node) => node.textContent)
  expect(values('algorithm')).toStrictEqual(['Mock (xếp kệ tất định)'])
  expect(values('lifo')).toStrictEqual(['Bật'])
  expect(values('timeLimit')).toStrictEqual(['30 giây'])
  expect(values('seed')).toStrictEqual(['20260914'])
  // Mã lần chạy là chuyện nội bộ của kho: không có ở đâu trên màn, kể cả trong phần gập
  expect(document.body.textContent).not.toMatch(/RUN-\d|REV-\d/)
  unmount()

  const db = getMockDb()
  const trip = await db.createTrip(twoCartonTrip())
  const request = twoCartonRequest()
  await db.addRevision({ tripId: trip.id, request, result: twoCartonResult() })
  await db.addRevision({ tripId: trip.id, request: { ...request, settings: { ...request.settings, enforceLifo: !request.settings.enforceLifo } }, result: { ...twoCartonResult(), jobId: 'MOCK-khac' } })
  renderPage(trip.id)
  await screen.findByRole('button', { name: 'Thiết lập đã chạy' })
  expect(settings()).toBeVisible()
  expect(new Set(values('lifo')).size).toBe(2)
  // Kết quả lưu lẻ không có chữ cái: đánh số theo thứ tự lưu
  expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label')?.split(',')[0])).toStrictEqual(['Phương án lưu 1', 'Phương án lưu 2'])
})

test('chuyến chưa có revision: trạng thái rỗng dẫn tới Thiết lập tối ưu', async () => {
  const trip = await getMockDb().createTrip(twoCartonTrip())
  const container = renderComparison(trip.id)

  expect(await screen.findByText('Chưa đủ phương án để so sánh')).toBeInTheDocument()
  expect(screen.getByText(/mới có 0 phương án đã lưu/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Thiết lập tối ưu' })).toHaveAttribute('href', `/chuyen/${trip.id}/toi-uu`)
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  expect(primaryActions(container)).toHaveLength(1)
})

test('chuyến có đúng một revision: trạng thái rỗng, kèm lối mở revision đó', async () => {
  const db = getMockDb()
  const trip = await db.createTrip(twoCartonTrip())
  const only = await db.addRevision({ tripId: trip.id, request: twoCartonRequest(), result: twoCartonResult() })
  renderComparison(trip.id)

  expect(await screen.findByText('Chưa đủ phương án để so sánh')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mở phương án đã có' })).toHaveAttribute(
    'href',
    `/chuyen/${trip.id}/phuong-an?revision=${only.id}`,
  )
  expect(screen.getByRole('link', { name: 'Thiết lập tối ưu' })).toHaveAttribute('href', `/chuyen/${trip.id}/toi-uu`)
  // Mục "Phương án đã lưu" (V2.3) liệt kê bản duy nhất với số thật của revision
  const saved = screen.getByRole('article', { name: 'Phương án lưu 1' })
  expect(within(saved).getByText('MOCK RESULT')).toBeInTheDocument()
  expect(within(saved).getByText(vi.percent(only.result.metrics.volumeUtilizationPercent))).toBeInTheDocument()
  expect(within(saved).queryByText(only.id)).toBeNull()
})
