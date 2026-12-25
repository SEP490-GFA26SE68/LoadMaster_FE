import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TooltipProvider } from '@/components/ui/Tooltip'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { createFormatter } from '@/lib/format'
import { I18nProvider, createTranslator } from '@/lib/i18n'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { approvedScene } from '@/test/scene'
import { signedInAs } from '@/test/signed-in'
import { gravityLines } from '../operations/gravity-lines'
import type { ScenePlacement } from '../scene-types'
import { ViewerPage } from '../ViewerPage'
import { driveCargo } from './drive-cargo'
import { driveStops, legFacts } from './drive-facts'

/**
 * "Chạy giả định" chạy đúng cách xếp **đang vẽ** trên khung 3D: chỉnh tay chưa duyệt thì bảng số tính lại theo bản chỉnh và đổi nhãn nguồn,
 * không lấy số đã lưu của phương án. Canvas thay bằng một thẻ (jsdom không dựng WebGL) giữ lại hàm chọn kiện.
 */
const TRIP = 'TRIP-2026-0914'
/** Kiện trên cùng của chồng, không kiện nào tựa lên: dời 10 cm về phía cửa là chỗ đặt hợp lệ. */
const EDITED = 'PKG-004-13'
const LOAD = { timeout: 8000 }
const canvas = vi.hoisted(() => ({ select: undefined as ((id: string) => void) | undefined }))

vi.mock('../scene/SceneCanvas', () => ({
  SceneCanvas: ({ onSelect }: { onSelect: (id: string) => void }) => {
    canvas.select = onSelect
    return <output aria-label="scene" />
  },
}))
vi.mock('../software-renderer', () => ({ usesSoftwareRenderer: () => false, usesIntegratedGpu: () => false, canCreateWebGL: () => true }))

const format = createFormatter('vi-VN')
const t = createTranslator('vi')
let media: MatchMediaControl

// Giảm chuyển động: Planner mở ở trọn phương án, không tự phát, nên chỉnh tay được ngay
beforeEach(() => { media = installMatchMedia({ '(prefers-reduced-motion: reduce)': true }) })
afterEach(() => { media.restore(); canvas.select = undefined })

async function openPlanner() {
  signedInAs('dispatcher')
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><I18nProvider><AuthProvider><TooltipProvider>
      <MemoryRouter initialEntries={[`/chuyen/${TRIP}/phuong-an`]}>
        <Routes><Route path="/chuyen/:tripId/phuong-an" element={<ViewerPage />} /></Routes>
      </MemoryRouter>
    </TooltipProvider></AuthProvider></I18nProvider></QueryClientProvider>,
  )
  await screen.findByRole('status', { name: 'scene' }, LOAD)
  return userEvent.setup()
}

const button = (name: string | RegExp) => screen.getAllByRole('button', { name })[0]!
const panel = () => screen.findByRole('region', { name: 'Số của chặng đang chạy' }, LOAD)

/** Hai dòng tải trục và hai dòng trọng tâm của chặng đầu, tính thẳng từ cách xếp này. */
async function firstLeg(edit: (placement: ScenePlacement) => ScenePlacement) {
  const model = await approvedScene(TRIP)
  const cargo = driveCargo(model, model.placements.map((placement) => placement.id === EDITED ? edit(placement) : placement))
  const { axles, centerOfMass } = legFacts(cargo, driveStops(cargo), 0)
  if (axles.status !== 'computed') throw new Error('Xe mẫu phải khai đủ trục')
  const loads = [axles.front, axles.rear].map(({ loadKg, limitKg }) => `${format.weight(loadKg)} / ${format.weight(limitKg!)}`)
  return { loads, gravity: gravityLines(centerOfMass, cargo.vehicle, t, format)! }
}

test('bản đã duyệt: số của phương án, nhãn MOCK RESULT', async () => {
  const user = await openPlanner()
  await user.click(button('Chạy giả định'))
  const { loads, gravity } = await firstLeg((placement) => placement)
  await waitFor(async () => { for (const line of [...loads, ...gravity]) expect(await panel()).toHaveTextContent(line) }, LOAD)
  expect(within(await panel()).queryByText('Ước tính')).not.toBeInTheDocument()
  expect(within(await panel()).getAllByText('MOCK RESULT').length).toBeGreaterThan(0)
})

test('dời một kiện rồi bấm Xem và chạy: số theo cách xếp đang vẽ, nhãn Ước tính', async () => {
  const user = await openPlanner()
  await user.click(button('Chỉnh sửa'))
  await screen.findByRole('button', { name: '10 cm' }, LOAD)
  act(() => canvas.select!(EDITED))
  await user.click(button('10 cm'))
  await user.click(button('Tăng X'))
  await user.click(button('Xem'))
  await user.click(button('Chạy giả định'))

  const saved = await firstLeg((placement) => placement)
  const edited = await firstLeg((placement) => ({ ...placement, position: { ...placement.position, x: placement.position.x + 10 } }))
  expect(edited.loads).not.toEqual(saved.loads)
  await waitFor(async () => { for (const line of [...edited.loads, ...edited.gravity]) expect(await panel()).toHaveTextContent(line) }, LOAD)
  expect(within(await panel()).getAllByText('Ước tính').length).toBeGreaterThan(0)
})
