import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { benchmarkScene } from '@/test/scene'
import { DriveBar } from './DriveBar'
import { DriveStatus } from './DriveStatus'
import { legFacts } from './drive-facts'
import { createDriveRun } from './drive-run'
import type { DriveRun } from './drive-types'

/** Thanh chạy đọc thẳng bộ điều khiển: chữ, nút và số phải theo đúng pha, và mọi số là số của chặng đang chạy. */

const model = benchmarkScene(132, 4)
let run: DriveRun

function show({ still = false, estimated = false, following = true } = {}) {
  run = createDriveRun({ model, placements: model.placements, still })!
  const legs = run.stops.map((_stop, index) => legFacts(run.cargo, run.stops, index))
  const onFollow = vi.fn()
  const onExit = vi.fn()
  render(<I18nProvider>
    <DriveStatus run={run} />
    <DriveBar run={run} legs={legs} following={following} estimated={estimated} onFollow={onFollow} onExit={onExit} />
  </I18nProvider>)
  return { legs, onFollow, onExit, user: userEvent.setup() }
}

const start = () => act(() => { run.controls.ready(); run.controls.factsReady() })
/** Tới giữa đoạn mang pha này của một chặng (điểm thứ `stopIndex`, đếm từ 0). */
const goTo = (phase: string, stopIndex = 0) => act(() => {
  const span = run.controls.timeline.spans.find((item) => item.phase === phase && item.stopIndex === stopIndex)!
  run.controls.seek((span.from + span.to) / 2)
})
const bar = () => screen.getByRole('region', { name: 'Chạy giả định' })

beforeEach(() => vi.restoreAllMocks())

describe('thanh của Chạy giả định', () => {
  test('mở ra là nút chính có con trỏ; bấm thì dừng, bấm nữa thì chạy tiếp', async () => {
    const { user } = show()
    expect(bar()).toHaveTextContent('Đang chuẩn bị')
    start()
    expect(bar()).not.toHaveTextContent('Đang chuẩn bị')
    expect(screen.getByRole('button', { name: 'Dừng' })).toHaveFocus()
    await user.keyboard(' ')
    expect(run.controls.getSnapshot().status).toBe('paused')
    await user.click(screen.getByRole('button', { name: 'Chạy tiếp' }))
    expect(run.controls.getSnapshot().status).toBe('running')
  })

  test('số kiện dễ đổ chỉ hiện lúc vào cua, lúc phanh, và đúng bằng số của chặng đang chạy', () => {
    const { legs } = show()
    start()
    expect(bar()).toHaveTextContent('Còn trên xe 132 / 132 kiện')
    const cornering = (stopIndex: number) => legs[stopIndex]!.restraint!.packages
      .filter(({ tipsWhen, slidesWhen }) => [...tipsWhen, ...slidesWhen].includes('CORNERING')).length
    goTo('corner')
    expect(bar()).toHaveTextContent('Nếu vào cua gấp')
    expect(bar()).toHaveTextContent(`${cornering(0)} / 132 kiện dễ đổ hoặc dễ trượt`)
    // Nhãn nguồn đứng cạnh câu, không chia bề ngang với dòng số: ở điện thoại dòng số từng bị cắt còn "36 / 132 kiện dễ đổ h…".
    expect(within(bar()).getByText('Nếu vào cua gấp').parentElement).toHaveTextContent('MOCK RESULT')
    expect(within(bar()).getByText(/kiện dễ đổ hoặc dễ trượt$/).parentElement).not.toHaveTextContent('MOCK RESULT')
    goTo('corner', 1)
    expect(cornering(1)).not.toBe(cornering(0))
    expect(bar()).toHaveTextContent(`${cornering(1)} / 108 kiện dễ đổ hoặc dễ trượt`)
    goTo('settle')
    expect(bar()).not.toHaveTextContent('dễ đổ')
    expect(bar()).not.toHaveTextContent('MOCK RESULT')
  })

  test('số do màn tự ước tính mang nhãn Ước tính, không mang MOCK RESULT', () => {
    show({ estimated: true })
    start()
    goTo('brake')
    expect(within(bar()).getByText('Ước tính')).toHaveAttribute('data-estimate-tag')
    expect(bar()).not.toHaveTextContent('MOCK RESULT')
  })

  test('hết chuyến thì nút chính là chạy lại, nút điểm kế khoá', () => {
    show()
    start()
    act(() => run.controls.seek(run.controls.timeline.durationMs))
    expect(bar()).toHaveTextContent('Còn trên xe 0 / 132 kiện')
    expect(screen.getByRole('button', { name: 'Chạy lại' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Điểm kế' })).toBeDisabled()
  })

  test('bấm Điểm kế tới hết chuyến: nút đó khoá thì con trỏ sang nút chạy lại', async () => {
    const { user } = show()
    start()
    for (const _stop of run.stops) await user.click(screen.getByRole('button', { name: 'Điểm kế' }))
    expect(run.controls.getSnapshot().status).toBe('finished')
    expect(screen.getByRole('button', { name: 'Chạy lại' })).toHaveFocus()
  })

  test('hết chuyến lúc con trỏ ở nút khác thì con trỏ đứng yên', async () => {
    const { user } = show()
    start()
    await user.click(screen.getByRole('button', { name: 'Điểm trước' }))
    act(() => run.controls.seek(run.controls.timeline.durationMs))
    expect(screen.getByRole('button', { name: 'Điểm trước' })).toHaveFocus()
  })

  test('Điểm trước về đầu chặng đang chạy', async () => {
    const { user } = show()
    start()
    goTo('unload', 1)
    await user.click(screen.getByRole('button', { name: 'Điểm trước' }))
    expect(run.controls.getSnapshot()).toMatchObject({ stopIndex: 1, phase: 'shut' })
  })

  test('chọn tốc độ hình thì lượt chạy chạy đúng tốc độ đó', async () => {
    const { user } = show()
    start()
    const speeds = within(screen.getByRole('group', { name: 'Tốc độ hình' }))
    expect(speeds.getByRole('button', { name: '×1' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(speeds.getByRole('button', { name: '×4' }))
    expect(run.controls.speed()).toBe(4)
    expect(speeds.getByRole('button', { name: '×4' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('tiến trình của cả chuyến: mốc của từng điểm ở lúc xe dừng mở cửa, dải đầy theo thời gian', () => {
    show()
    start()
    const { durationMs, spans } = run.controls.timeline
    for (const { stopIndex, stopName } of run.stops) {
      const open = spans.find((span) => span.phase === 'open' && span.stopIndex === stopIndex)!
      expect(Number.parseFloat(within(bar()).getByTitle(stopName).style.left)).toBeCloseTo((open.from / durationMs) * 100, 3)
    }
    act(() => { run.controls.toggle(); run.controls.seek(durationMs / 4) })
    expect(bar().querySelector<HTMLElement>('.origin-left')!.style.transform).toBe('scaleX(0.25)')
  })

  test('giảm chuyển động: không có tốc độ, nút chính là Điểm kế và mỗi lần bấm sang một cảnh', async () => {
    const { user } = show({ still: true })
    start()
    expect(screen.queryByRole('group', { name: 'Tốc độ hình' })).toBeNull()
    const before = run.controls.time()
    await user.click(screen.getByRole('button', { name: 'Điểm kế' }))
    expect(run.controls.time()).toBeGreaterThan(before)
  })

  test('camera đang theo xe thì nút Theo xe ẩn mà vẫn giữ chỗ', () => {
    show()
    expect(screen.getByRole('button', { name: 'Theo xe' })).toHaveClass('invisible')
  })

  test('người xem tự xoay camera thì có nút theo xe; Thoát gọi đúng nơi đóng', async () => {
    const { user, onFollow, onExit } = show({ following: false })
    start()
    expect(screen.getByRole('button', { name: 'Theo xe' })).not.toHaveClass('invisible')
    await user.click(screen.getByRole('button', { name: 'Theo xe' }))
    expect(onFollow).toHaveBeenCalledOnce()
    // Nút vừa bấm ẩn đi: con trỏ không được rơi khỏi thanh.
    expect(screen.getByRole('button', { name: 'Dừng' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Thoát chạy giả định' }))
    expect(onExit).toHaveBeenCalledOnce()
  })

  test('vùng đọc báo từng điểm bằng chữ', () => {
    show()
    start()
    goTo('unload')
    expect(screen.getByRole('status')).toHaveTextContent(model.stops[0]!.name)
  })
})
