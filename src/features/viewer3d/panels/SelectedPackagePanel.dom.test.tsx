import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import type { LoosePackage } from '@/domain/plan-metrics'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { I18nProvider } from '@/lib/i18n'
import { sceneBox } from '@/test/scene'
import { SelectedPackagePanel, type SelectedPackageProps } from './SelectedPackagePanel'

/** Seam: thẻ kiện đang chọn — thông số chính, phần sau "Xem thêm", cảnh báo ổn định, hàng nút. */
const CARD = { name: 'Kiện đang chọn' }
const lower = sceneBox('A-01')
const upper = sceneBox('A-02', 0, 0, 10)

function cardOf(placement: ScenePlacement, props: Partial<SelectedPackageProps> = {}) {
  return (
    <MemoryRouter>
      <I18nProvider>
        <SelectedPackagePanel placement={placement} placements={[lower, upper]} totalSteps={2} stops={[{ number: 1, name: 'Kho Dĩ An', packageCount: 1 }]}
          tripId="TRIP-001" onFocus={() => undefined} {...props} />
      </I18nProvider>
    </MemoryRouter>
  )
}

function renderCard(loose: ReadonlyMap<string, LoosePackage>) {
  render(cardOf(lower, { loose, placements: [lower] }))
  return within(screen.getByRole('complementary', CARD))
}

const labels = () => within(screen.getByRole('complementary', CARD)).getAllByRole('term').map((term) => term.textContent)
const MAIN = ['Kích thước (D × R × C)', 'Khối lượng', 'Thứ tự xếp', 'Thứ tự dỡ', 'Vị trí (từ vách trước · vách trái · sàn)']

test('the main figures come first; the rest opens from "Xem thêm" and stays open for the next package', async () => {
  const user = userEvent.setup()
  const { rerender } = render(cardOf(lower))
  expect(labels()).toStrictEqual(MAIN)

  const more = screen.getByRole('button', { name: 'Xem thêm' })
  expect(more).toHaveAttribute('aria-expanded', 'false')
  await user.click(more)
  expect(more).toHaveAttribute('aria-expanded', 'true')
  expect(labels()).toStrictEqual([...MAIN, 'Kiện gốc', 'Tỷ lệ đỡ đáy', 'Hướng xoay', 'Xếp chồng'])
  expect(document.getElementById(more.getAttribute('aria-controls')!)).toHaveTextContent('Lớp 1 · nằm trên sàn')

  rerender(cardOf(upper))
  expect(more).toHaveAttribute('aria-expanded', 'true')
  expect(document.getElementById(more.getAttribute('aria-controls')!)).toHaveTextContent('Lớp 2 · đặt trên A-01')

  await user.click(more)
  expect(labels()).toStrictEqual(MAIN)
})

test('the card names the handling class and the declared packaging, only when the data says so', () => {
  const { rerender } = render(cardOf(sceneBox('A-01', 0, 0, 0, { handlingClass: 'REFRIGERATED', packaging: 'FOAM_BOX' })))
  expect(labels()).toStrictEqual([...MAIN, 'Loại hàng', 'Bao bì'])
  const values = within(screen.getByRole('complementary', CARD)).getAllByRole('definition').map((item) => item.textContent)
  expect(values.slice(-2)).toStrictEqual(['Hàng lạnh', 'Thùng xốp'])

  rerender(cardOf(sceneBox('A-01', 0, 0, 0, { handlingClass: 'STANDARD' })))
  expect(labels()).toStrictEqual([...MAIN, 'Loại hàng'])
})

test('a constraint issue shows without opening anything', () => {
  render(cardOf(lower, { issues: [{ code: 'SUPPORT_BELOW_MIN', severity: 'warning', packageInstanceId: 'A-01', params: { ratio: 0.4, required: 0.7 } }] }))
  const issues = within(screen.getByRole('region', { name: 'Ràng buộc' }))
  expect(issues.getAllByRole('listitem')).toHaveLength(1)
  expect(issues.queryByText('Không có lỗi hay cảnh báo')).not.toBeInTheDocument()
})

test('the package actions sit together below the scrolling part, named in full', () => {
  render(cardOf(lower, { onEdit: () => undefined, pin: { pending: false, onToggle: () => undefined, disabledReason: 'Chuyến còn Nháp' } }))
  const actions = within(document.querySelector<HTMLElement>('[data-package-actions]')!)
  expect(actions.getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent))
    .toStrictEqual(['Tập trung vào kiện', 'Chỉnh sửa kiện', 'Ghim'])
  expect(actions.getByRole('button', { name: 'Ghim' })).toHaveAccessibleDescription('Chuyến còn Nháp')
  expect(document.querySelector('[data-package-scroll]')).not.toContainElement(actions.getByRole('button', { name: 'Ghim' }))
})

test('a package that may tip or slide says in which situation, each on its own line', () => {
  const card = renderCard(new Map([['A-01', { packageInstanceId: 'A-01', tipsWhen: ['BRAKING'], slidesWhen: ['BRAKING', 'CORNERING'] }]]))
  const warning = within(card.getByRole('region', { name: 'Ổn định khi phanh và vào cua' }))
  expect(warning.getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual(['Dễ đổ khi phanh gấp', 'Dễ trượt khi phanh gấp và vào cua'])
  expect(card.queryByText(/[Vv]ùng/)).not.toBeInTheDocument()
})

test('a package that stands firm has no stability warning', () => {
  const card = renderCard(new Map())
  expect(card.queryByRole('region', { name: 'Ổn định khi phanh và vào cua' })).not.toBeInTheDocument()
})
