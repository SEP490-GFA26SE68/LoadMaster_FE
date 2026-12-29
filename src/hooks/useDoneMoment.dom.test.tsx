import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { useDoneMoment } from './useDoneMoment'

const watch = (finished: boolean | undefined, arrived = false) =>
  renderHook(({ value }: { value: boolean | undefined }) => useDoneMoment(value, arrived), { initialProps: { value: finished } })

test('việc xong lúc màn đang mở thì vẽ dấu một lần', () => {
  const { result, rerender } = watch(undefined)
  rerender({ value: false })
  expect(result.current.play).toBe(false)
  rerender({ value: true })
  expect(result.current.play).toBe(true)
  act(() => result.current.onPlayed())
  expect(result.current.play).toBe(false)
})

test('mở lại việc đã xong từ trước thì dấu đứng sẵn', () => {
  const { result, rerender } = watch(undefined)
  rerender({ value: true })
  expect(result.current.play).toBe(false)
})

test('mở ra từ nút hoàn tất thì vẽ ngay, xong rồi không vẽ lại', () => {
  const { result, rerender } = watch(true, true)
  expect(result.current.play).toBe(true)
  act(() => result.current.onPlayed())
  rerender({ value: true })
  expect(result.current.play).toBe(false)
})
