import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, test } from 'vitest'
import type { AxleLoads } from '@/domain/metrics'
import { createFormatter } from '@/lib/format'
import { I18nProvider, createTranslator } from '@/lib/i18n'
import { createMockDb, type Trip } from '@/lib/mock-db'
import { approvedScene, benchmarkScene } from '@/test/scene'
import { formatRoundedDuration } from '../operations/handling-format'
import type { ViewerSceneModel } from '../scene-types'
import { DriveHud } from './DriveHud'
import { legFacts } from './drive-facts'
import { situationCounts } from './drive-panel-facts'
import { mockRouteLegs } from './drive-route'
import { createDriveRun } from './drive-run'
import type { DriveLeg, DriveRun } from './drive-types'
import { driveSummaryChunk } from './summary-chunk'
import type { DriveRouteSource } from './useDriveRouteQuery'

/** Bảng số và bảng tổng kết của "Chạy giả định": số trên màn là số của hàm thuần, thứ không có nguồn là một câu lý do. */

const TRIP = 'TRIP-2026-0914'
const format = createFormatter('vi-VN')
const t = createTranslator('vi')
let trip: Trip
let planned: ViewerSceneModel
let run: DriveRun
let legs: DriveLeg[]

beforeAll(async () => {
  trip = await createMockDb().getTrip(TRIP)
  planned = await approvedScene(TRIP)
  await driveSummaryChunk.load()
})

type Setup = { model?: ViewerSceneModel; source?: DriveRouteSource; estimated?: boolean; stale?: boolean; ready?: number }

function show({ model = planned, source = { kind: 'store', trip }, estimated = false, stale = false, ready = Infinity }: Setup = {}) {
  run = createDriveRun({ model, placements: model.placements, still: false })!
  legs = run.stops.map((_stop, index) => legFacts(run.cargo, run.stops, index))
  render(<QueryClientProvider client={new QueryClient()}><I18nProvider>
    <DriveHud run={run} legs={legs.map((leg, index) => index < ready ? leg : null)} source={source} estimated={estimated} stale={stale} />
  </I18nProvider></QueryClientProvider>)
  act(() => { run.controls.ready(); run.controls.factsReady() })
}

/** Tới giữa đoạn đường mang pha này trên chặng `stopIndex`. */
const goTo = (phase: string, stopIndex = 0) => act(() => {
  const span = run.controls.timeline.spans.find((item) => item.phase === phase && item.stopIndex === stopIndex)!
  run.controls.seek((span.from + span.to) / 2)
})
const finish = () => act(() => run.controls.seek(run.controls.timeline.durationMs))
const panel = () => screen.getByRole('region', { name: 'Số của chặng đang chạy' })
const summary = () => screen.getByRole('region', { name: 'Tổng kết chuyến chạy giả định' })
const computed = (axles: AxleLoads) => {
  if (axles.status !== 'computed') throw new Error('Xe mẫu phải khai đủ trục')
  return axles
}

describe('bảng số của chặng đang chạy', () => {
  test('tải trục và trọng tâm là của đúng số hàng xe chở trên chặng đó', () => {
    show()
    for (const index of [0, 2]) {
      goTo('cruise', index)
      const leg = legs[index]!
      const { front, rear } = computed(leg.axles)
      expect(panel()).toHaveTextContent(`Khi chở ${leg.onBoard} kiện tới điểm ${index + 1}`)
      expect(panel()).toHaveTextContent(`${format.weight(front.loadKg)} / ${format.weight(front.limitKg!)}`)
      expect(panel()).toHaveTextContent(`${format.weight(rear.loadKg)} / ${format.weight(rear.limitKg!)}`)
      expect(panel()).toHaveTextContent(format.length(leg.centerOfMass!.position.x))
      expect(panel()).toHaveTextContent('MOCK RESULT')
    }
    expect(legs[2]!.onBoard).toBeLessThan(legs[0]!.onBoard)
  })

  test('đầu bảng đếm kiện còn trên xe, theo từng kiện đang dỡ', () => {
    show()
    const total = planned.placements.length
    goTo('cruise')
    expect(panel()).toHaveTextContent(`Điểm 1 / ${planned.stops.length} · còn ${total} kiện`)
    goTo('unload')
    const { unloaded } = run.controls.getSnapshot()
    expect(unloaded).toBeGreaterThan(0)
    expect(panel()).toHaveTextContent(`Điểm 1 / ${planned.stops.length} · còn ${total - unloaded} kiện`)
  })

  test('kiện được viền lúc vào cua, lúc phanh luôn đi cùng số đếm, giả định và lời khuyên', () => {
    show({ model: benchmarkScene(132, 4), source: { kind: 'store', trip: undefined } })
    const counts = situationCounts(legs[0]!)!
    expect(counts.CORNERING + counts.BRAKING).toBeGreaterThan(0)
    for (const [phase, label, count] of [['corner', 'Nếu vào cua gấp', counts.CORNERING], ['brake', 'Nếu phanh gấp', counts.BRAKING]] as const) {
      goTo(phase)
      const active = panel().querySelector('[data-active]')!
      expect(active).toHaveTextContent(label)
      expect(active).toHaveTextContent(`${count} / ${legs[0]!.onBoard} kiện dễ đổ hoặc dễ trượt`)
    }
    expect(panel()).toHaveTextContent('chèn, buộc hàng trước khi chạy')
    expect(panel()).toHaveTextContent('là giả định, chưa đo trên sàn xe')
    goTo('cruise')
    expect(panel().querySelector('[data-active]')).toBeNull()
  })

  test('chặng chưa tính xong nói đang tính, không có số nào', () => {
    show({ ready: 1 })
    goTo('cruise', 1)
    expect(panel()).toHaveTextContent('Đang tính')
    expect(panel()).not.toHaveTextContent(/kg/)
  })

  test('xe chưa khai trục: một câu lý do, không có số tải', () => {
    const { axles: _axles, ...vehicle } = planned.vehicle
    show({ model: { ...planned, vehicle } })
    expect(panel()).toHaveTextContent('Chưa kiểm tải trục')
    expect(panel()).not.toHaveTextContent(/kg/)
    expect(panel()).toHaveTextContent('Trọng tâm hàng (G)')
  })

  test('quãng đường theo tuyến của chuyến; chưa tối ưu tuyến hay tuyến khác thứ tự thì là câu lý do', () => {
    show()
    expect(panel()).toHaveTextContent(/\d+,\d km · thời gian chạy/)
  })
  test.each([
    ['chưa tối ưu tuyến', () => ({ ...trip, routePlan: undefined }), 'Chuyến chưa tối ưu tuyến nên chưa có quãng đường.'],
    ['thứ tự khác', () => ({ ...trip, stops: [...trip.stops].reverse() }), 'Tuyến hiện tại không khớp thứ tự điểm của phương án này.'],
  ])('tuyến không dùng được (%s)', (_name, source, sentence) => {
    show({ source: { kind: 'store', trip: source() } })
    expect(panel()).toHaveTextContent(sentence)
    expect(panel()).not.toHaveTextContent(/ km/)
  })

  test('màn hẹp: dòng trên thanh chạy mở và đóng bảng', async () => {
    show()
    const row = screen.getByRole('button', { name: /^Điểm 1 \/ / })
    expect(row).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(document.getElementById(row.getAttribute('aria-controls')!)).toBe(panel())
  })

  test('không chỗ nào ghi vận tốc hay nói kiện sẽ đổ', () => {
    show()
    for (const phase of ['depart', 'cruise', 'corner', 'brake', 'unload']) {
      goTo(phase)
      expect(document.body).not.toHaveTextContent(/km\/h|sẽ đổ/)
    }
  })

  test('bản đang chỉnh tay: số của xe là ước tính, tuyến vẫn là của kho mẫu', () => {
    show({ estimated: true })
    expect(within(panel()).getByText('Ước tính')).toBeInTheDocument()
    expect(within(panel()).getByText('MOCK RESULT')).toBeInTheDocument()
  })
})

describe('bảng tổng kết', () => {
  test('hiện khi giao xong điểm cuối, thay bảng số; chạy lại thì bảng số về', () => {
    show()
    expect(screen.queryByRole('region', { name: 'Tổng kết chuyến chạy giả định' })).toBeNull()
    finish()
    expect(summary()).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Số của chặng đang chạy' })).toBeNull()
    act(() => run.controls.restart())
    expect(panel()).toBeInTheDocument()
  })

  test('mỗi điểm một hàng khớp hàm thuần, hàng cuối cộng cả chuyến', () => {
    show()
    finish()
    const rows = within(summary()).getAllByRole('row')
    const route = mockRouteLegs(trip)!
    const distance = (km: number, seconds: number) => `${format.decimal(km)} km · ${formatRoundedDuration(seconds, t, format)}`
    expect(rows).toHaveLength(run.stops.length + 2)
    run.stops.forEach((stop, index) => {
      const row = rows[index + 1]!
      const { front, rear } = computed(legs[index]!.axles)
      const heavier = front.loadKg / front.limitKg! > rear.loadKg / rear.limitKg! ? front : rear
      expect(within(row).getByRole('rowheader')).toHaveTextContent(stop.stopName)
      expect(row).toHaveTextContent(`Số kiện dỡ${stop.order.length}`)
      expect(row).toHaveTextContent(`Kiện phải dời${stop.movedIds.length}`)
      expect(row).toHaveTextContent(`${format.weight(heavier.loadKg)} / ${format.weight(heavier.limitKg!)}`)
      expect(row).toHaveTextContent(`${legs[index]!.restraint!.looseCount} / ${legs[index]!.onBoard}`)
      expect(row).toHaveTextContent(`Quãng đường, thời gian${distance(route[index]!.km, route[index]!.seconds)}`)
    })
    expect(rows.at(-1)).toHaveTextContent(`Cả chuyến · ${run.stops.length} điểm`)
    expect(rows.at(-1)).toHaveTextContent(`Số kiện dỡ${planned.placements.length}`)
    expect(rows.at(-1)).toHaveTextContent(distance(route.reduce((sum, { km }) => sum + km, 0), route.reduce((sum, { seconds }) => sum + seconds, 0)))
  })

  test('không có nguồn thì bỏ cột và nói lý do', () => {
    const { axles: _axles, ...vehicle } = planned.vehicle
    show({ model: { ...planned, vehicle }, source: { kind: 'store', trip: { ...trip, routePlan: undefined } } })
    finish()
    const names = within(summary()).getAllByRole('columnheader').map(({ textContent }) => textContent)
    expect(names).toEqual(['Điểm', 'Số kiện dỡ', 'Kiện phải dời', 'Dễ đổ, dễ trượt'])
    expect(summary()).toHaveTextContent('Chưa kiểm tải trục')
    expect(summary()).toHaveTextContent('Chuyến chưa tối ưu tuyến nên chưa có quãng đường.')
  })

  test('phương án lỗi thời nói rõ; phương án thiếu thứ tự dỡ ghi thứ tự gợi ý', () => {
    show({ stale: true, model: { ...planned, placements: planned.placements.map((placement) => ({ ...placement, unloadingOrder: 0 })) } })
    expect(panel()).toHaveTextContent('Thứ tự dỡ gợi ý')
    finish()
    expect(summary()).toHaveTextContent('Thứ tự dỡ gợi ý')
    expect(summary().querySelector('[data-drive-stale]')).not.toBeNull()
  })
  test('phương án còn hiệu lực và có thứ tự dỡ thì không có hai câu đó', () => {
    show()
    finish()
    expect(summary()).not.toHaveTextContent('Thứ tự dỡ gợi ý')
    expect(summary().querySelector('[data-drive-stale]')).toBeNull()
  })
})
