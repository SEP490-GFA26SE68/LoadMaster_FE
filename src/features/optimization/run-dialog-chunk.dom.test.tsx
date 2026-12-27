import { expect, test, vi } from 'vitest'
import { BackendRerunAction } from './BackendRerunAction'
import { BackendSetupRun } from './BackendSetupRun'
import { OptimizationSetupPage } from './OptimizationSetupPage'
import { backendRunDialogChunk, mockRunDialogChunk } from './run-dialog-chunk'

const loaded = vi.hoisted(() => [] as string[])
vi.mock('./BackendRunDialog', () => {
  loaded.push('máy chủ')
  return { BackendRunDialog: () => null }
})
vi.mock('./OptimizationRunDialog', () => {
  loaded.push('kho mẫu')
  return { OptimizationRunDialog: () => null }
})

/** Hộp chạy (hình, sóng tìm kiếm, cảnh kết) là gói tải riêng: mở màn chưa kéo theo mã của nó. */
test('ba nơi mở hộp chạy không import mã của hộp; gói tải thì mã mới chạy', async () => {
  expect([BackendSetupRun, BackendRerunAction, OptimizationSetupPage].every((screen) => typeof screen === 'function')).toBe(true)
  expect(loaded).toEqual([])
  await backendRunDialogChunk.load()
  await mockRunDialogChunk.load()
  expect(loaded).toEqual(['máy chủ', 'kho mẫu'])
})
