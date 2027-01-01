import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const scene = {}, invalidate = vi.fn(), keepCalloutsOut = vi.fn()
const canvas = document.createElement('canvas')
vi.mock('@react-three/fiber', () => ({ useThree: (pick: (state: object) => unknown) => pick({ scene, gl: { domElement: canvas }, invalidate }) }))
vi.mock('../scene/callout-registry', () => ({ keepCalloutsOut }))
const { HudKeepOut } = await import('./HudKeepOut')

let report = () => {}
const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom }) as DOMRect

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    constructor(handler: () => void) { report = handler }
    observe() {}
    disconnect() {}
  })
  document.body.innerHTML = '<div><div data-planner-stage><div data-hud-stops></div></div></div>'
  document.querySelector('[data-planner-stage]')!.append(canvas)
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(box(0, 72, 1366, 690))
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); invalidate.mockClear(); keepCalloutsOut.mockClear() })

test('HUD báo mà không hộp nào đổi thì khung đang nghỉ không bị vẽ lại', () => {
  const stops = vi.spyOn(document.querySelector('[data-hud-stops]')!, 'getBoundingClientRect').mockReturnValue(box(12, 84, 308, 487))
  render(<HudKeepOut />)
  act(() => report())
  expect(keepCalloutsOut).toHaveBeenLastCalledWith(scene, [{ x: 160, y: 213.5, width: 296, height: 403 }])
  expect(invalidate).toHaveBeenCalledTimes(1)

  act(() => { report(); report() })
  expect(invalidate).toHaveBeenCalledTimes(1)

  stops.mockReturnValue(box(12, 84, 308, 300))
  act(() => report())
  expect(invalidate).toHaveBeenCalledTimes(2)
})
