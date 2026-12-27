import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import type { LoosePackage } from '@/domain/plan-metrics'
import { I18nProvider } from '@/lib/i18n'
import { sceneBox } from '@/test/scene'
import { SelectedPackagePanel } from './SelectedPackagePanel'

/** Seam: phần cảnh báo ổn định của thẻ kiện đang chọn. */
function renderCard(loose: ReadonlyMap<string, LoosePackage>) {
  const placement = sceneBox('A-01')
  render(
    <MemoryRouter>
      <I18nProvider>
        <SelectedPackagePanel placement={placement} placements={[placement]} totalSteps={1} stops={[{ number: 1, name: 'Kho Dĩ An', packageCount: 1 }]}
          loose={loose} tripId="TRIP-001" onFocus={() => undefined} />
      </I18nProvider>
    </MemoryRouter>,
  )
  return within(screen.getByRole('complementary', { name: 'Kiện đang chọn' }))
}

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
