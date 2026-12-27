import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { OptimizationRunDialog, type RunDialogContext, type RunDialogFinale } from './OptimizationRunDialog'
import { DEFAULT_SETUP } from './optimization-request'
import type { RunProgress } from './run-progress'

/**
 * Hộp chạy tối ưu của kho mẫu: thùng xe đầy dần theo phần việc thật (`checked / workload`), dải khối chạy vòng khi chưa có số, đứng yên khi
 * người dùng chọn giảm chuyển động, các bước thật của lần chạy, và cảnh kết khi kết quả đã lưu.
 */

const CONTEXT: RunDialogContext = {
  tripId: 'TRIP-2026-0914', vehicleName: 'Truck 6m', vehicleSize: { length: 6, width: 2.35, height: 2.4 }, total: 10, values: DEFAULT_SETUP, credit: null,
}

afterEach(() => vi.unstubAllGlobals())

function reduceMotion() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)', media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }))
}

function renderDialog(progress: RunProgress | null, { finale = null, onCancel = () => {} }: { finale?: RunDialogFinale | null; onCancel?: () => void } = {}) {
  const tree = (next: RunProgress | null) => (
    <MemoryRouter>
      <I18nProvider><OptimizationRunDialog progress={next} context={CONTEXT} onCancel={onCancel} finale={finale} /></I18nProvider>
    </MemoryRouter>
  )
  const view = render(tree(progress))
  const dialog = screen.getByRole('dialog')
  const figure = () => {
    const stage = dialog.querySelector('[data-run-figure]')
    if (!stage) throw new Error('Không thấy sân khấu của hộp thoại')
    return stage
  }
  /** Số khối đang vẽ: mỗi cột ghi số khối của mình. */
  const boxes = () => [...figure().querySelectorAll('[data-run-boxes]')].reduce((sum, column) => sum + Number(column.getAttribute('data-run-boxes')), 0)
  return { dialog, figure, boxes, rerender: (next: RunProgress | null) => view.rerender(tree(next)) }
}

const halfway: RunProgress = { total: 10, stage: 'pack', plans: { GON_NHAT: { placed: 10, total: 10 }, GOM_DIEM_GIAO: { placed: 5, total: 10 } } }
const finished: RunProgress = {
  total: 10, stage: 'save',
  plans: { GON_NHAT: { placed: 10, total: 10 }, GOM_DIEM_GIAO: { placed: 10, total: 10 }, VUNG_NHAT: { placed: 10, total: 10 } },
}

test('the truck fills with the real share of work done, and says what the boxes stand for', () => {
  const { dialog, figure, boxes, rerender } = renderDialog(finished)
  const full = boxes()
  expect(full).toBeGreaterThan(50)
  // Khối mới rơi vào chỗ của nó; cả thùng đầy trong một lượt vẫn chỉ là vài phần tử chuyển động
  const falls = [...figure().querySelectorAll('[data-run-fall]')]
  expect(falls.length).toBeGreaterThan(0)
  expect(falls.length).toBeLessThanOrEqual(24)
  expect(falls.every((fall) => fall.classList.contains('run-drop'))).toBe(true)

  rerender(halfway)
  expect(within(dialog).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '15')
  expect(within(dialog).getByRole('progressbar')).toHaveAttribute('aria-valuemax', '30')
  // 15 / 30 kiện đã xét: đúng nửa số khối, làm tròn xuống
  expect(figure()).toHaveAttribute('data-run-figure', 'determinate')
  expect(boxes()).toBe(Math.floor(full / 2))
  expect(within(dialog).getByText('Hình minh hoạ theo số kiện đã xét')).toBeVisible()

  // Hình không có số nào của riêng nó
  const svg = figure().querySelector('[data-run-truck]')
  expect(svg).toHaveAttribute('aria-hidden', 'true')
  expect(svg?.textContent).toBe('')
})

test('before the first progress event the truck is empty and a wave of boxes runs through it: no fill level, no caption', () => {
  for (const progress of [null, { total: 10, stage: 'reserve', plans: {} } satisfies RunProgress]) {
    const { dialog, figure, boxes } = renderDialog(progress)
    expect(figure()).toHaveAttribute('data-run-figure', 'indeterminate')
    expect(boxes()).toBe(0)
    expect(figure().querySelector('[data-run-wave]')).toHaveClass('run-wave')
    expect(within(dialog).queryByText('Hình minh hoạ theo số kiện đã xét')).toBeNull()
    cleanup()
  }
})

test('with reduced motion nothing moves: the boxes stand at the current level, and without a number the truck is empty', () => {
  reduceMotion()
  const { figure, boxes, rerender } = renderDialog(halfway)
  expect(boxes()).toBeGreaterThan(20)
  expect(figure().querySelector('.run-drop')).toBeNull()

  rerender({ total: 10, stage: 'reserve', plans: {} })
  expect(figure()).toHaveAttribute('data-run-figure', 'indeterminate')
  expect(boxes()).toBe(0)
  expect(figure().querySelector('[data-run-wave]')).toBeNull()
})

test('the steps of the run follow the stage the run reports', () => {
  const { dialog, rerender } = renderDialog({ ...halfway, stage: 'pack' })
  const steps = () => within(dialog).getByRole('list', { name: 'Các bước của lần chạy' }).querySelectorAll('li')
  expect([...steps()].map((step) => step.textContent)).toStrictEqual(['Giữ credit: đã xong', 'Xếp các phương án: đang làm', 'Lưu kết quả: chưa tới'])
  expect(steps()[1]).toHaveAttribute('aria-current', 'step')

  rerender(finished)
  expect([...steps()].map((step) => step.getAttribute('data-state'))).toStrictEqual(['done', 'done', 'current'])
  expect(steps()[2]).toHaveAttribute('aria-current', 'step')
})

test('a running run has a clock against its time limit and can still be cancelled', async () => {
  const onCancel = vi.fn()
  const { dialog } = renderDialog(halfway, { onCancel })
  expect(dialog.querySelector('[data-run-clock]')).toHaveTextContent(/^Thời gian đã chạy00:00Giới hạn \d\d:\d\d$/)
  expect(within(dialog).getByRole('status')).toHaveTextContent('Đã xong 1 / 3 phương án')
  await userEvent.setup().click(within(dialog).getByRole('button', { name: 'Huỷ' }))
  expect(onCancel).toHaveBeenCalledOnce()
})

test('once the run is saved the dialog shows its plans, offers the comparison as the one primary action, and closing cancels nothing', async () => {
  const onCancel = vi.fn()
  const finale: RunDialogFinale = {
    cards: [{ key: 'REV-9', label: 'A', objective: 'GON_NHAT', placed: 9, total: 10, volumePercent: 61.5, thumbnail: null }],
    compareTo: '/chuyen/TRIP-2026-0914/so-sanh?lan-chay=RUN-9', onView: vi.fn(), onClose: vi.fn(),
  }
  const { dialog } = renderDialog(finished, { finale, onCancel })
  expect(dialog).toHaveAccessibleName('Lần chạy đã xong')
  expect(dialog.querySelectorAll('[data-run-finale] > li')).toHaveLength(1)
  expect(dialog.querySelector('[data-run-figure]')).toBeNull()
  expect(dialog.querySelector('[data-run-clock]')).toBeNull()
  expect(within(dialog).queryByRole('button', { name: 'Huỷ' })).toBeNull()

  const view = within(dialog).getByRole('link', { name: 'Xem các phương án' })
  expect(view).toHaveAttribute('href', finale.compareTo)
  expect(view).toHaveFocus()

  await userEvent.setup().click(within(dialog).getByRole('button', { name: 'Đóng' }))
  expect(finale.onClose).toHaveBeenCalledOnce()
  expect(onCancel).not.toHaveBeenCalled()
})
