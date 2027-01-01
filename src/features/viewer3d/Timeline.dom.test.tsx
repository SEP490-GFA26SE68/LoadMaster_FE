import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { sceneBox } from '@/test/scene'
import { Timeline } from './Timeline'

/** Bề rộng của hàng ô trong jsdom: 180 px là 10 ô. */
const RAIL_PX = 180

class FixedRail implements ResizeObserver {
  private readonly notify: ResizeObserverCallback
  constructor(notify: ResizeObserverCallback) { this.notify = notify }
  observe() { this.notify([{ contentRect: { width: RAIL_PX } } as ResizeObserverEntry], this) }
  unobserve() {}
  disconnect() {}
}

/** Hàng chia đều cho các điểm giao đưa vào, theo đúng thứ tự xếp. */
function cargo(stops: readonly number[], perStop: number) {
  return stops.flatMap((stop, group) => Array.from({ length: perStop }, (_, i) =>
    sceneBox(`PKG-${group}-${i}`, 0, 0, 0, { stop, step: group * perStop + i + 1 })))
}

function show(stops: readonly number[], perStop: number, kind: 'loading' | 'unloading' = 'loading') {
  const placements = cargo(stops, perStop)
  const noop = () => undefined
  render(<I18nProvider><Timeline placements={placements} step={1} totalSteps={placements.length} playing={false} speed={1} kind={kind}
    orderedOverride={kind === 'unloading' ? placements : undefined} onStepChange={noop} onStepForward={noop} onStepBackward={noop}
    onGoToStart={noop} onTogglePlaying={noop} onSpeedChange={noop} /></I18nProvider>)
  return {
    cells: [...document.querySelectorAll<HTMLElement>('[data-sequence-cell]')],
    labels: [...document.querySelectorAll<HTMLElement>('[data-timeline-label]')],
  }
}

beforeEach(() => { vi.stubGlobal('ResizeObserver', FixedRail) })
afterEach(() => { vi.unstubAllGlobals() })

describe('nhãn điểm giao của thanh bước', () => {
  it('mỗi điểm giao một nhãn dưới đúng các ô của nó, theo thứ tự của lượt đang xem', () => {
    const { cells, labels } = show([4, 3, 2, 1], 5)
    expect(cells).toHaveLength(10)
    expect(labels.map((label) => label.textContent)).toEqual(['4Điểm 4', '3Điểm 3', '2Điểm 2', '1Điểm 1'])
    // Ô đầu của mỗi đoạn, trừ đoạn đầu, hở thêm 3 px; nhãn hở đúng như vậy và rộng bằng số ô của đoạn
    const starts = cells.flatMap((cell, i) => cell.style.marginLeft === '3px' ? [i] : [])
    expect(starts).toHaveLength(3)
    expect(labels.map((label) => label.style.marginLeft)).toEqual(['0px', '3px', '3px', '3px'])
    const counts = [...starts, cells.length].map((end, i) => end - [0, ...starts][i]!)
    expect(labels.map((label) => label.style.flex)).toEqual(counts.map((count) => `${count} 0 ${(count - 1) * 2}px`))
  })

  it('lượt dỡ đi từ điểm 1, một điểm giao thì một nhãn dài hết hàng', () => {
    expect(show([1, 2], 10, 'unloading').labels.map((label) => label.textContent)).toEqual(['1Điểm 1', '2Điểm 2'])
    document.body.replaceChildren()
    const { cells, labels } = show([1], 10)
    expect(labels).toHaveLength(1)
    expect(labels[0]!.style.flex).toBe(`${cells.length} 0 ${(cells.length - 1) * 2}px`)
  })

  it('nhãn chỉ để nhìn: trình đọc màn hình nghe điểm giao ở thanh trượt và dòng hiện tại', () => {
    const { labels } = show([2, 1], 10)
    for (const label of labels) expect(label.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(screen.getByRole('slider', { name: 'Bước xếp' })).toHaveAttribute('aria-valuetext')
  })
})
