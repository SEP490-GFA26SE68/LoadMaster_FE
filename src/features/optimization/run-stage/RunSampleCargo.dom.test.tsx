import { render } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { sampleLoad } from './run-truck-boxes'
import { runView } from './run-truck-shape'
import { RunSampleCargo } from './RunSampleCargo'

const TRUCK = { length: 7.2, width: 2.35, height: 2.4 }

function renderCargo(still = false) {
  const real = runView(TRUCK)
  const project = vi.fn(real.project)
  const view = { ...real, project }
  const tree = (share: number) => <svg><RunSampleCargo load={sampleLoad(TRUCK, share, null)} view={view} still={still} /></svg>
  const result = render(tree(0.5))
  return {
    /** Số khối được chiếu lại kể từ lần hỏi trước: khối không được vẽ lại thì không chiếu điểm nào. */
    projected: () => {
      const calls = project.mock.calls.length
      project.mockClear()
      return calls
    },
    columns: () => [...result.container.querySelectorAll('[data-run-column]')],
    falls: () => [...result.container.querySelectorAll('[data-run-fall]')],
    show: (share: number) => result.rerender(tree(share)),
  }
}

test('mỗi lần đọc chỉ vẽ lại cột có khối mới: các cột khác không tính lại gì', () => {
  const { projected, columns, falls, show } = renderCargo()
  const perBox = projected() / 49
  expect(falls()).toHaveLength(17)
  const before = columns()

  // 49 → 54 khối: chỉ cột thứ sáu đổi, từ 4 lên 9 khối.
  show(0.55)
  expect(projected()).toBe(perBox * 9)
  expect(columns().every((column, index) => column === before[index])).toBe(true)
  expect(columns().map((column) => column.getAttribute('data-run-boxes'))).toEqual(['9', '9', '9', '9', '9', '9'])

  // Lần đọc trả đúng số cũ: không vẽ lại khối nào.
  show(0.55)
  expect(projected()).toBe(0)
})

test('khối đã đứng yên gộp thành ba nét mỗi cột, chỉ khối mới là phần tử chuyển động', () => {
  const { columns, falls, show } = renderCargo()
  show(0.55)
  const last = columns()[5]!
  expect(last.querySelectorAll(':scope > path')).toHaveLength(3)
  expect([...last.querySelectorAll('[data-run-fall]')]).toHaveLength(5)
  expect(falls().every((fall) => fall.classList.contains('run-drop'))).toBe(true)
})

test('giảm chuyển động: cùng số khối, không phần tử nào mang hoạt ảnh', () => {
  const { columns, falls } = renderCargo(true)
  expect(columns().reduce((sum, column) => sum + Number(column.getAttribute('data-run-boxes')), 0)).toBe(49)
  expect(falls().some((fall) => fall.classList.contains('run-drop'))).toBe(false)
})
