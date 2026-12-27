import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { installFakeIntersectionObserver, type FakeIntersectionObserverControl } from '@/test/intersection-observer'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { YardScene } from './YardScene'

const REDUCED = '(prefers-reduced-motion: reduce)'
const PAUSE = 'Tạm dừng cảnh kho'
const RESUME = 'Cho cảnh kho chạy tiếp'

let io: FakeIntersectionObserverControl
let media: MatchMediaControl
let hidden = false
const play = vi.fn(() => Promise.resolve())
const pause = vi.fn()

function renderScene() {
  const view = render(
    <I18nProvider>
      <YardScene />
    </I18nProvider>,
  )
  return { ...view, video: () => view.container.querySelector('video'), image: () => view.container.querySelector('img') }
}

const setHidden = (value: boolean) => {
  hidden = value
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
}

beforeEach(() => {
  io = installFakeIntersectionObserver()
  media = installMatchMedia({ [REDUCED]: false })
  hidden = false
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause)
  play.mockClear()
  play.mockImplementation(() => Promise.resolve())
  pause.mockClear()
})

afterEach(() => {
  io.restore()
  media.restore()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'connection')
})

describe('Cảnh kho của màn đăng nhập', () => {
  it('chỉ chạy khi cảnh lộ ra, không tiếng, lặp và ẩn với trình đọc màn hình', () => {
    const { video } = renderScene()
    expect(video()).toHaveAttribute('aria-hidden', 'true')
    expect(video()).toHaveAttribute('preload', 'none')
    expect(video()?.muted).toBe(true)
    expect(video()?.loop).toBe(true)
    expect(video()?.getAttribute('poster')).toContain('kho')
    expect(play).not.toHaveBeenCalled()

    io.triggerAll()
    expect(play).toHaveBeenCalledTimes(1)

    io.triggerAll(false)
    expect(pause).toHaveBeenCalled()
  })

  it('nút tạm dừng và chạy tiếp là một nút, tên nói việc sẽ xảy ra', () => {
    renderScene()
    io.triggerAll()
    pause.mockClear()

    fireEvent.click(screen.getByRole('button', { name: PAUSE }))
    expect(pause).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: RESUME }))
    expect(play).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('button', { name: PAUSE })).toBeInTheDocument()
  })

  it('tab ẩn thì dừng, hiện lại thì chạy tiếp; đã bấm tạm dừng thì vẫn dừng', () => {
    renderScene()
    io.triggerAll()
    pause.mockClear()

    setHidden(true)
    expect(pause).toHaveBeenCalledTimes(1)
    setHidden(false)
    expect(play).toHaveBeenCalledTimes(2)

    fireEvent.click(screen.getByRole('button', { name: PAUSE }))
    setHidden(true)
    setHidden(false)
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('trình duyệt chặn tự chạy thì nút đổi sang chạy tiếp', async () => {
    play.mockImplementation(() => Promise.reject(new DOMException('chặn', 'NotAllowedError')))
    renderScene()
    io.triggerAll()
    expect(await screen.findByRole('button', { name: RESUME })).toBeInTheDocument()
  })

  it('giảm chuyển động: chỉ ảnh tĩnh, không video, không nút', () => {
    media.restore()
    media = installMatchMedia({ [REDUCED]: true })
    const { video, image } = renderScene()
    expect(video()).toBeNull()
    expect(image()?.getAttribute('src')).toContain('kho')
    expect(image()).toHaveAttribute('alt', '')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('tiết kiệm dữ liệu: chỉ ảnh tĩnh', () => {
    Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } })
    const { video, image } = renderScene()
    expect(video()).toBeNull()
    expect(image()).not.toBeNull()
  })

  it('trình duyệt không biết cảnh có lộ ra không (jsdom, bản cũ): chỉ ảnh tĩnh, không gọi play', () => {
    io.restore()
    vi.stubGlobal('IntersectionObserver', undefined)
    const { video } = renderScene()
    expect(video()).toBeNull()
    expect(play).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
    io = installFakeIntersectionObserver()
  })

  it('video tải lỗi: về ảnh tĩnh và không còn nút bấm vào mà không chạy gì', async () => {
    play.mockImplementation(() => Promise.reject(new DOMException('no supported source', 'NotSupportedError')))
    const { video, image } = renderScene()
    io.triggerAll()
    await act(async () => {})
    expect(video()).toBeNull()
    expect(image()?.getAttribute('src')).toContain('kho')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('hai lần giao cắt báo chung một lượt (cuộn nhanh qua cảnh): theo lần sau cùng, không chạy ngoài khung nhìn', () => {
    renderScene()
    const observer = io.instances.at(-1)
    const entry = (isIntersecting: boolean) => ({ isIntersecting }) as IntersectionObserverEntry
    act(() => observer?.callback([entry(true), entry(false)], observer))
    expect(play).not.toHaveBeenCalled()
  })

  // Trình duyệt thật: hết `<source>` để thử thì lời hứa của `play()` treo mãi, chỉ thẻ `<source>` cuối báo `error`
  it('hai tệp video đều không tải được: về ảnh tĩnh, không nút; tệp đầu hỏng thì vẫn chờ tệp sau', () => {
    play.mockImplementation(() => new Promise(() => {}))
    const { container, video, image } = renderScene()
    io.triggerAll()
    const [first, last] = [...container.querySelectorAll('source')] as [HTMLSourceElement, HTMLSourceElement]
    fireEvent.error(first)
    expect(video()).not.toBeNull()
    fireEvent.error(last)
    expect(video()).toBeNull()
    expect(image()).not.toBeNull()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
