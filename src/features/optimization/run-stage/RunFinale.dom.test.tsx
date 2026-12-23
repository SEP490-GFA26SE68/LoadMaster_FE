import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { CARD_STAGGER_MS, type FinaleCard } from './run-finale'
import { RunFinale } from './RunFinale'

/**
 * Ba hình của cảnh kết không dựng trong cùng một khung hình: mỗi thẻ có tên, số và thùng xe trống ngay từ đầu, kiện chỉ vào trang khi tới
 * lượt thẻ đó — cảnh vẫn mượt trên máy yếu dù mỗi phương án có hàng trăm kiện.
 */

const cube = (x: number) => ({ x, y: 0, z: 0, length: 1, width: 1, height: 1, color: '#E69F00' })
const card = (label: string, placed: number): FinaleCard => ({
  key: label,
  label,
  objective: 'GON_NHAT',
  placed,
  total: 3,
  volumePercent: 40,
  thumbnail: { container: { length: 7.2, width: 2.3, height: 2.4 }, boxes: [cube(0), cube(2), cube(4)], placedCount: 3 },
})

beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }) })
afterEach(() => { vi.useRealTimers() })

const cargoPerCard = () => screen.getAllByRole('listitem').map((item) => item.querySelectorAll('.run-finale-drop').length)
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

test('mỗi thẻ có tên, số và thùng xe từ đầu; kiện chỉ được dựng khi tới lượt thẻ', () => {
  render(<I18nProvider><RunFinale cards={[card('A', 3), card('B', 2), card('C', 1)]} /></I18nProvider>)
  expect(screen.getAllByRole('img').map((image) => image.getAttribute('aria-label'))).toEqual([
    expect.stringContaining('A'), expect.stringContaining('B'), expect.stringContaining('C'),
  ])
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    expect.stringContaining('3 / 3'), expect.stringContaining('2 / 3'), expect.stringContaining('1 / 3'),
  ])
  expect(cargoPerCard()).toEqual([0, 0, 0])

  wait(0)
  expect(cargoPerCard()).toEqual([3, 0, 0])
  wait(CARD_STAGGER_MS)
  expect(cargoPerCard()).toEqual([3, 3, 0])
  wait(CARD_STAGGER_MS)
  expect(cargoPerCard()).toEqual([3, 3, 3])
})

test('lượt rơi đầu của thẻ nào cũng bắt đầu ngay khi kiện của thẻ đó vào trang', () => {
  render(<I18nProvider><RunFinale cards={[card('A', 3), card('B', 2)]} /></I18nProvider>)
  wait(0)
  wait(CARD_STAGGER_MS)
  const starts = screen.getAllByRole('listitem').map((item) => (item.querySelector('.run-finale-drop') as SVGGElement).style.getPropertyValue('--drop-at'))
  expect(starts).toEqual(['0ms', '0ms'])
})
