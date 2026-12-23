import { act, render, screen } from '@testing-library/react'
import { Component, createElement, type ComponentType, type ReactNode } from 'react'
import { expect, test, vi } from 'vitest'
import { chunkLoader } from './chunk-loader'
import { useChunk } from './useChunk'

/**
 * Gói tải lười nạp bằng state: gói đã có thì nội dung có ngay ở lần vẽ đầu, gói vừa về thì nội dung thay phần chờ ngay — `lazy` +
 * `Suspense` của React giữ lần lộ nội dung tới đủ 300 ms sau khi hiện phần chờ.
 */
const Content = () => <p>Nội dung</p>

/** Gói giả: mỗi lần tải là một lời hứa test tự hoàn tất. */
function fakeChunk() {
  const requests: { resolve: (value: ComponentType) => void; reject: (error: unknown) => void }[] = []
  const loader = chunkLoader(() => new Promise<ComponentType>((resolve, reject) => { requests.push({ resolve, reject }) }))
  function Screen() {
    const Loaded = useChunk(loader)
    return Loaded ? createElement(Loaded) : <p>Đang tải</p>
  }
  return { loader, requests, Screen }
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  override render() { return this.state.failed ? <p>Màn lỗi</p> : this.props.children }
}

test('a chunk that is already here shows on the very first render', async () => {
  const { loader, requests, Screen } = fakeChunk()
  loader.preload()
  await act(async () => requests[0]?.resolve(Content))
  render(<Screen />)
  expect(screen.getByText('Nội dung')).toBeInTheDocument()
  expect(requests).toHaveLength(1)
})

test('the fallback stays until the chunk arrives; every caller shares one download', async () => {
  const { loader, requests, Screen } = fakeChunk()
  loader.preload()
  render(<><Screen /><Screen /></>)
  expect(screen.getAllByText('Đang tải')).toHaveLength(2)
  expect(requests).toHaveLength(1)
  await act(async () => requests[0]?.resolve(Content))
  expect(screen.getAllByText('Nội dung')).toHaveLength(2)
  expect(screen.queryByText('Đang tải')).not.toBeInTheDocument()
})

test('a failed download reaches the error screen, and the next visit downloads again', async () => {
  const silent = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const { requests, Screen } = fakeChunk()
  const visit = () => render(<Boundary><Screen /></Boundary>)
  const first = visit()
  await act(async () => requests[0]?.reject(new Error('mất mạng')))
  expect(screen.getByText('Màn lỗi')).toBeInTheDocument()
  first.unmount()
  visit()
  expect(requests).toHaveLength(2)
  await act(async () => requests[1]?.resolve(Content))
  expect(screen.getByText('Nội dung')).toBeInTheDocument()
  silent.mockRestore()
})
