import { act, render } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { FIRST_FRAME_LIMIT_MS } from '../useFirstFrameLimit'

/** R3F giả theo đúng vòng lặp thật: chạy mọi `useFrame`, rồi chỉ tự vẽ khi không `useFrame` nào ưu tiên lớn hơn 0. */
const r3f = vi.hoisted(() => {
  const subscribers: { callback: () => void; priority: number }[] = []
  const host = { style: { visibility: '' } }
  return {
    subscribers,
    host,
    draws: 0,
    held: () => subscribers.some((entry) => entry.priority > 0),
    state: {
      gl: { compileAsync: vi.fn<() => Promise<unknown>>(), getContext: () => ({}) },
      scene: { name: 'scene' },
      camera: { name: 'camera' },
      events: { connected: host },
      invalidate: vi.fn(),
    },
  }
})
vi.mock('@react-three/fiber', async () => {
  const { useLayoutEffect } = await import('react')
  return {
    useThree: <T,>(selector: (state: { get: () => typeof r3f.state }) => T) => selector({ get: () => r3f.state }),
    useFrame: (callback: () => void, priority = 0) => {
      useLayoutEffect(() => {
        const entry = { callback, priority }
        r3f.subscribers.push(entry)
        return () => { r3f.subscribers.splice(r3f.subscribers.indexOf(entry), 1) }
      })
    },
  }
})

/** Card giả: rảnh ngay, trừ khi bài test giữ câu trả lời lại. */
const card = vi.hoisted(() => ({ busy: false, software: false, release: () => {} }))
vi.mock('../software-renderer', () => ({ usesSoftwareRenderer: () => card.software }))
vi.mock('./gpu-settled', () => ({
  whenGpuSettled: (_gl: unknown, alive: () => boolean, onSettled: () => void) => {
    card.release = () => { if (alive()) onSettled() }
    if (!card.busy) card.release()
  },
}))

const { AfterWarmup, SHADER_WARMUP_TIMEOUT_MS } = await import('./ShaderWarmup')

function frame() {
  act(() => { for (const entry of [...r3f.subscribers]) entry.callback() })
  if (!r3f.held()) r3f.draws += 1
}

/** Đứng thay camera: ghi lại lúc effect canh khung của nó chạy thì khung vẽ còn bị giữ hay không. */
const framed: boolean[] = []
function Camera() {
  useEffect(() => { framed.push(r3f.held()) }, [])
  return null
}

function deferred() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((done, fail) => { resolve = done; reject = fail })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  r3f.draws = 0
  card.busy = false
  card.software = false
  framed.length = 0
  r3f.host.style.visibility = ''
  r3f.state.gl.compileAsync.mockReset()
  r3f.state.invalidate.mockReset()
})
afterEach(() => vi.useRealTimers())

test('reports "sent" as soon as the shaders are handed to the browser, without waiting for the compile', () => {
  r3f.state.gl.compileAsync.mockReturnValue(deferred().promise)
  const handleSent = vi.fn()
  render(<AfterWarmup onSent={handleSent}><Camera /></AfterWarmup>)
  expect(handleSent).not.toHaveBeenCalled()
  frame()
  expect(handleSent).toHaveBeenCalledTimes(1)
  frame()
  expect(handleSent).toHaveBeenCalledTimes(1)
  expect(r3f.held()).toBe(true)
})

test('no frame is drawn until every shader is compiled, and the camera is framed before the first one', async () => {
  const compile = deferred()
  r3f.state.gl.compileAsync.mockReturnValue(compile.promise)
  render(<AfterWarmup><Camera /></AfterWarmup>)
  frame()
  frame()
  frame()
  expect(r3f.state.gl.compileAsync).toHaveBeenCalledExactlyOnceWith(r3f.state.scene, r3f.state.camera)
  expect(r3f.draws).toBe(0)
  expect(framed, 'the opening camera move must not run out behind a blank canvas').toEqual([])
  expect(r3f.host.style.visibility, 'labels of a camera that is not framed yet stay out of sight').toBe('hidden')

  await act(async () => { compile.resolve(); await compile.promise })
  expect(framed).toEqual([true])
  expect(r3f.held()).toBe(false)
  expect(r3f.host.style.visibility).toBe('')
  expect(r3f.state.invalidate).toHaveBeenCalled()
  frame()
  expect(r3f.draws).toBe(1)
})

test('shaders are ready but the card is still drawing the page: the first frame waits, without blocking', async () => {
  card.busy = true
  const compile = deferred()
  r3f.state.gl.compileAsync.mockReturnValue(compile.promise)
  render(<AfterWarmup><Camera /></AfterWarmup>)
  frame()
  await act(async () => { compile.resolve(); await compile.promise })
  frame()
  expect(r3f.draws).toBe(0)
  act(() => card.release())
  frame()
  expect(r3f.draws).toBe(1)
})

test('without a graphics card there is nothing to wait for: the first frame follows the compile', async () => {
  card.busy = true
  card.software = true
  const compile = deferred()
  r3f.state.gl.compileAsync.mockReturnValue(compile.promise)
  render(<AfterWarmup><Camera /></AfterWarmup>)
  frame()
  await act(async () => { compile.resolve(); await compile.promise })
  frame()
  expect(r3f.draws).toBe(1)
})

test('a card that stays busy cannot hold the first frame past the limit', async () => {
  card.busy = true
  const compile = deferred()
  r3f.state.gl.compileAsync.mockReturnValue(compile.promise)
  render(<AfterWarmup><Camera /></AfterWarmup>)
  frame()
  await act(async () => { compile.resolve(); await compile.promise })
  act(() => vi.advanceTimersByTime(SHADER_WARMUP_TIMEOUT_MS))
  frame()
  expect(r3f.draws).toBe(1)
  act(() => card.release())
  expect(framed).toEqual([true])
})

test('a compile that never settles still lets the first frame through after the limit, once', async () => {
  const compile = deferred()
  r3f.state.gl.compileAsync.mockReturnValue(compile.promise)
  render(<AfterWarmup><Camera /></AfterWarmup>)
  frame()
  act(() => vi.advanceTimersByTime(SHADER_WARMUP_TIMEOUT_MS - 1))
  frame()
  expect(r3f.draws).toBe(0)
  act(() => vi.advanceTimersByTime(1))
  frame()
  expect(r3f.draws).toBe(1)
  await act(async () => { compile.resolve(); await compile.promise })
  expect(framed).toEqual([true])
})

test.each([
  ['throws', () => { throw new Error('context lost') }],
  ['rejects', () => Promise.reject(new Error('context lost'))],
])('a compile that %s never keeps the canvas blank', async (_, compile) => {
  r3f.state.gl.compileAsync.mockImplementation(compile)
  render(<AfterWarmup><Camera /></AfterWarmup>)
  await act(async () => { for (const entry of [...r3f.subscribers]) entry.callback() })
  frame()
  expect(r3f.draws).toBe(1)
  expect(framed).toEqual([true])
})

test('leaving the screen while compiling stops the wait', async () => {
  const compile = deferred()
  r3f.state.gl.compileAsync.mockReturnValue(compile.promise)
  const view = render(<AfterWarmup><Camera /></AfterWarmup>)
  frame()
  view.unmount()
  expect(r3f.held()).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
  await act(async () => { compile.resolve(); await compile.promise })
  expect(framed).toEqual([])
})

test('the wait is far shorter than the limit after which a screen says the 3D view failed', () => {
  expect(SHADER_WARMUP_TIMEOUT_MS).toBeLessThanOrEqual(FIRST_FRAME_LIMIT_MS / 5)
})
