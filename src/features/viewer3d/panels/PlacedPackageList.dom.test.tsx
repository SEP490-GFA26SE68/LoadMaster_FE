import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { ConstraintIssue } from '@/domain/constraints'
import type { LoosePackage } from '@/domain/plan-metrics'
import { I18nProvider } from '@/lib/i18n'
import { sceneBox, seedScene } from '@/test/scene'
import { PlacedPackageList } from './PlacedPackageList'

/** Seam: danh sách kiện đã xếp của Planner (LM-049) trên revision seed thật. */
async function renderList(issues: readonly ConstraintIssue[] = []) {
  const scene = await seedScene()
  const onSelect = vi.fn()
  render(
    <I18nProvider>
      <PlacedPackageList placements={scene.placements} stops={scene.stops} issues={issues} selectedId={null} onSelect={onSelect} />
    </I18nProvider>,
  )
  return { scene, onSelect }
}

const rows = () => within(screen.getByRole('list')).getAllByRole('button')

test('lists placed packages and narrows by stop and by id search', async () => {
  const { scene } = await renderList()
  expect(screen.getByText(`Đang hiện 100 / ${scene.placements.length} kiện`)).toBeInTheDocument()

  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Mọi điểm giao' }), '2')
  const atStop2 = scene.placements.filter((p) => p.stop === 2)
  expect(rows()).toHaveLength(Math.min(atStop2.length, 100))

  const target = atStop2[0]!
  await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm theo mã kiện' }), target.id)
  // Dòng: ô điểm giao, mã kiện, rồi kích thước · khối lượng (V2.3)
  expect(rows().map((row) => row.textContent?.slice(0, target.id.length + 1))).toContain(`2${target.id}`)
})

test('a package that may tip or slide is marked in its row and can be filtered for; a plan with none has no such filter', async () => {
  const { scene } = await renderList()
  expect(screen.queryByRole('checkbox', { name: 'Chỉ kiện dễ đổ hoặc dễ trượt' })).not.toBeInTheDocument()
  expect(screen.queryByText(/^Dễ (đổ|trượt)$/)).not.toBeInTheDocument()
  cleanup()

  const placements = ['A-01', 'B-01', 'C-01'].map((id, index) => sceneBox(id, index * 100, 0, 0, { step: index + 1 }))
  const loose = new Map<string, LoosePackage>([
    ['B-01', { packageInstanceId: 'B-01', tipsWhen: ['BRAKING'], slidesWhen: ['BRAKING', 'CORNERING'] }],
    ['C-01', { packageInstanceId: 'C-01', tipsWhen: [], slidesWhen: ['CORNERING'] }],
  ])
  render(<I18nProvider><PlacedPackageList placements={placements} stops={scene.stops} issues={[]} loose={loose} selectedId={null} onSelect={() => undefined} /></I18nProvider>)
  const tags = () => rows().map((row) => ['Dễ đổ', 'Dễ trượt'].filter((tag) => row.textContent?.includes(tag)))
  expect(tags()).toStrictEqual([[], ['Dễ đổ', 'Dễ trượt'], ['Dễ trượt']])
  await userEvent.click(screen.getByRole('checkbox', { name: 'Chỉ kiện dễ đổ hoặc dễ trượt' }))
  expect(tags()).toStrictEqual([['Dễ đổ', 'Dễ trượt'], ['Dễ trượt']])
})

test('a row names the handling class only when it is not ordinary cargo', async () => {
  const scene = await seedScene()
  const placements = [
    sceneBox('A-01', 0, 0, 0, { step: 1 }),
    sceneBox('B-01', 100, 0, 0, { step: 2, handlingClass: 'STANDARD' }),
    sceneBox('C-01', 200, 0, 0, { step: 3, handlingClass: 'HAZARDOUS' }),
  ]
  render(<I18nProvider><PlacedPackageList placements={placements} stops={scene.stops} issues={[]} selectedId={null} onSelect={() => undefined} /></I18nProvider>)
  expect(rows().map((row) => ['Thường', 'Nguy hiểm'].filter((name) => row.textContent?.includes(name)))).toStrictEqual([[], [], ['Nguy hiểm']])
})

test('only-warnings keeps the packages an issue names, and a click selects', async () => {
  const scene = await seedScene()
  const [first, second] = scene.placements
  const { onSelect } = await renderList([
    { code: 'NOT_STACKABLE', severity: 'warning', packageInstanceId: first!.id, relatedIds: [second!.id], params: {} },
  ] satisfies ConstraintIssue[])
  await userEvent.click(screen.getByRole('checkbox', { name: 'Chỉ kiện có cảnh báo' }))
  expect(rows()).toHaveLength(2)
  await userEvent.click(rows()[0]!)
  expect(onSelect).toHaveBeenCalledWith(first!.id)
})

test('a pinned package is marked in its row by the pin icon and the words "Đã ghim"', async () => {
  const scene = await seedScene()
  const placements = [sceneBox('A-01', 0, 0, 0, { step: 1, stop: 2, pinned: true }), sceneBox('B-01', 100, 0, 0, { step: 2, stop: 1 })]
  render(<I18nProvider><PlacedPackageList placements={placements} stops={scene.stops} issues={[]} selectedId={null} onSelect={() => undefined} /></I18nProvider>)
  expect(rows().map((row) => [row.textContent?.includes('A-01'), row.textContent?.includes('Đã ghim'), row.querySelector('svg.lucide-pin') !== null]))
    .toStrictEqual([[true, true, true], [false, false, false]])
})
