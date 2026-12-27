import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { useEditorMode } from './useEditorMode'

const chunk = vi.hoisted(() => ({ kit: null as object | null, arrive: () => {}, fail: () => {} }))
const toastError = vi.hoisted(() => vi.fn())
vi.mock('sonner', () => ({ toast: { error: toastError } }))
vi.mock('./editor-chunk', () => ({
  editorChunk: {
    ready: () => chunk.kit, preload: () => {},
    load: () => new Promise((resolve, reject) => { chunk.arrive = () => { chunk.kit = {}; resolve(chunk.kit) }; chunk.fail = () => reject(new Error('offline')) }),
  },
}))

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>
function open() {
  const change = vi.fn()
  const hook = renderHook(({ driving }) => useEditorMode(change, driving), { wrapper, initialProps: { driving: false } })
  return { change, ...hook }
}
beforeEach(() => { chunk.kit = null; toastError.mockClear() })

test('gói đã về thì đổi ngay trong cú bấm; chưa về thì đổi khi gói về', async () => {
  const { change, result } = open()
  result.current('edit')
  expect(change).not.toHaveBeenCalled()
  await act(async () => chunk.arrive())
  expect(change.mock.calls).toEqual([['edit']])
  result.current('view')
  result.current('edit')
  expect(change.mock.calls).toEqual([['edit'], ['view'], ['edit']])
})

test('tải hỏng: báo lỗi, ở lại chế độ Xem', async () => {
  const { change, result } = open()
  result.current('edit')
  await act(async () => chunk.fail())
  expect(change).not.toHaveBeenCalled()
  expect(toastError).toHaveBeenCalledTimes(1)
})

test('trong lúc chờ gói mà mở Chạy giả định, bấm Xem hay đóng Planner thì không vào Chỉnh sửa nữa', async () => {
  const drive = open()
  drive.result.current('edit')
  drive.rerender({ driving: true })
  await act(async () => chunk.arrive())
  expect(drive.change).not.toHaveBeenCalled()

  chunk.kit = null
  const back = open()
  back.result.current('edit')
  back.result.current('view')
  await act(async () => chunk.arrive())
  expect(back.change.mock.calls).toEqual([['view']])

  chunk.kit = null
  const closed = open()
  closed.result.current('edit')
  closed.unmount()
  await act(async () => chunk.arrive())
  expect(closed.change).not.toHaveBeenCalled()
})
