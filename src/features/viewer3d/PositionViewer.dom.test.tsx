import { render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { I18nProvider } from '@/lib/i18n'
import { benchmarkScene } from '@/test/scene'
import { PositionViewer } from './PositionViewer'

/**
 * Màn kho của web giữ khung 3D không xe (`decoration` tắt); chỉ bản nhúng cho app mobile bật `showVehicle` để vẽ cả cabin, bánh, gầm.
 * Canvas thay bằng hàm ghi lại prop (jsdom không dựng WebGL).
 */
const sceneProps = vi.fn<(props: { decoration?: boolean; xraySelection?: boolean }) => void>()
vi.mock('./scene/SceneCanvas', () => ({
  SceneCanvas: (props: { decoration?: boolean; xraySelection?: boolean }) => {
    sceneProps(props)
    return null
  },
}))

window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

const model = benchmarkScene(132)
const current = model.placements[0]!

function renderViewer(showVehicle?: boolean) {
  render(
    <I18nProvider>
      <MemoryRouter>
        <PositionViewer model={model} current={current} showVehicle={showVehicle} />
      </MemoryRouter>
    </I18nProvider>,
  )
  return sceneProps.mock.lastCall?.[0]
}

beforeEach(() => sceneProps.mockClear())

test('keeps the vehicle off by default', () => {
  const props = renderViewer()
  expect(props?.decoration).toBe(false)
  expect(props?.xraySelection).toBe(true)
})

test('draws the full vehicle when showVehicle is set', () => {
  const props = renderViewer(true)
  expect(props?.decoration).toBe(true)
  expect(props?.xraySelection).toBe(true)
})

/** Màn xem phương án đã nói tên chuyến và trạng thái ở thanh trên: khung 3D không nhắc lại, để chỗ cho hình. */
test('shows no caption over the scene while only looking at the plan', () => {
  render(
    <I18nProvider>
      <MemoryRouter>
        <PositionViewer model={model} preview={{ selectedId: null, confirmedIds: new Set(), onSelect: () => {} }} />
      </MemoryRouter>
    </I18nProvider>,
  )
  expect(screen.queryByText('Phương án đã duyệt · Chỉ xem')).not.toBeInTheDocument()
  expect(screen.getByText('Viền sáng: kiện đang xem. Chọn kiện không xác nhận đã xếp.')).toBeInTheDocument()
})
