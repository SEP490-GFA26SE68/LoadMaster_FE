import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { useInspectorTab } from './useInspectorTab'

const chunk = vi.hoisted(() => ({ kit: null as object | null, arrive: () => {}, fail: () => {} }))
const toastError = vi.hoisted(() => vi.fn())
vi.mock('sonner', () => ({ toast: { error: toastError } }))
vi.mock('./inspector-chunk', () => ({
  inspectorChunk: {
    ready: () => chunk.kit, preload: () => {},
    load: () => new Promise((resolve, reject) => { chunk.arrive = () => { chunk.kit = {}; resolve(chunk.kit) }; chunk.fail = () => reject(new Error('offline')) }),
  },
}))

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>
const mount = () => renderHook(() => useInspectorTab(false), { wrapper }).result
beforeEach(() => { chunk.kit = null; toastError.mockClear() })

test('gói chưa về thì hộp mở khi gói về; đã về thì mở và đổi tab ngay trong cú bấm', async () => {
  const hook = mount()
  act(() => hook.current.open('operations'))
  expect(hook.current.tab).toBeNull()
  await act(async () => chunk.arrive())
  expect(hook.current.tab).toBe('operations')
  act(() => hook.current.open('metrics'))
  expect(hook.current.tab).toBe('metrics')
  act(() => hook.current.close())
  expect(hook.current.tab).toBeNull()
})

test('đang chờ gói mà đóng (vào Chỉnh sửa, Chạy giả định) thì hộp không tự hiện lại', async () => {
  const hook = mount()
  act(() => hook.current.open('package'))
  act(() => hook.current.close())
  await act(async () => chunk.arrive())
  expect(hook.current.tab).toBeNull()
})

test('tải hỏng: báo lỗi, hộp vẫn đóng', async () => {
  const hook = mount()
  act(() => hook.current.open('display'))
  await act(async () => chunk.fail())
  expect(hook.current.tab).toBeNull()
  expect(toastError).toHaveBeenCalledTimes(1)
})
