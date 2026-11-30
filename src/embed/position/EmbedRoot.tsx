import { Component, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { PositionViewer } from '@/features/viewer3d/PositionViewer'
import { I18nProvider, loadLocale, useLocale } from '@/lib/i18n'
import { parseEmbedCommand } from './embed-command'
import { postEmbedEvent, webglAvailable } from './embed-events'
import { embedViewOf, type EmbedView } from './embed-view'

/** Điều đang vẽ, giữ ngoài React: lệnh mới tính từ điều trước đó (`embedViewOf(command, previous)`), kể cả lệnh tới trước khi cây React gắn. */
type ViewStore = {
  readonly get: () => EmbedView | null
  readonly set: (view: EmbedView) => void
  readonly subscribe: (listener: () => void) => () => void
}

function createViewStore(): ViewStore {
  let view: EmbedView | null = null
  const listeners = new Set<() => void>()
  return {
    get: () => view,
    set: (next) => {
      view = next
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** Lỗi của khung 3D báo `unavailable error` cho app; nguồn mới (`resetKey`) thử vẽ lại mà không gắn lại khung khi không có lỗi. */
type BoundaryProps = { resetKey: string; children: ReactNode }
type BoundaryState = { failed: boolean; resetKey: string }

class ViewerBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): BoundaryState | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey }
  }

  componentDidCatch() {
    postEmbedEvent({ kind: 'unavailable', reason: 'error' })
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Chờ `canvas` của khung 3D có mặt rồi thêm hai khung hình (khung đầu đã vẽ) mới báo `shown`. Gắn lại theo nguồn: mỗi nguồn báo một lần. */
function ShownProbe({ within }: { within: RefObject<HTMLElement | null> }) {
  useEffect(() => {
    let frame = 0
    const look = () => {
      if (within.current?.querySelector('canvas')) {
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => postEmbedEvent({ kind: 'shown' }))
        })
        return
      }
      frame = requestAnimationFrame(look)
    }
    look()
    return () => cancelAnimationFrame(frame)
  }, [within])
  return null
}

function EmbedRoot({ store }: { store: ViewStore }) {
  const view = useSyncExternalStore(store.subscribe, store.get)
  const [hasWebgl] = useState(webglAvailable)
  const { setLocale } = useLocale()
  const wrapper = useRef<HTMLDivElement>(null)
  const locale = view?.locale
  const unavailableKey = view?.kind === 'unavailable' ? view.sourceKey : null

  useLayoutEffect(() => {
    if (locale !== undefined) setLocale(locale)
  }, [locale, setLocale])

  useEffect(() => {
    if (!hasWebgl) postEmbedEvent({ kind: 'unavailable', reason: 'webgl' })
  }, [hasWebgl])

  useEffect(() => {
    if (hasWebgl && unavailableKey !== null) postEmbedEvent({ kind: 'unavailable', reason: 'scene' })
  }, [hasWebgl, unavailableKey])

  useEffect(() => {
    // `webglcontextlost` không nổi bọt: nghe ở pha bắt trên `document` để thấy mọi `canvas`
    const handleContextLost = () => postEmbedEvent({ kind: 'unavailable', reason: 'context-lost' })
    document.addEventListener('webglcontextlost', handleContextLost, true)
    return () => document.removeEventListener('webglcontextlost', handleContextLost, true)
  }, [])

  const placementIdOf = view?.kind === 'scene' ? view.placementIdOf : null
  const handleSelect = useCallback((id: string | null) => {
    postEmbedEvent({ kind: 'select', id: id === null ? null : placementIdOf?.get(id) ?? id })
  }, [placementIdOf])
  const scenePreview = view?.kind === 'scene' ? view.preview : undefined
  const preview = useMemo(() => scenePreview && { ...scenePreview, onSelect: handleSelect }, [scenePreview, handleSelect])

  return <div ref={wrapper} className="h-dvh w-full overflow-hidden bg-canvas-1">
    {hasWebgl && view?.kind === 'scene' ? <ViewerBoundary resetKey={view.sourceKey}>
      <PositionViewer model={view.model} current={view.current} leftOutIds={view.leftOutIds} preview={preview}
        vehicleBodyStyle={view.vehicleBodyStyle} showVehicle />
      <ShownProbe key={view.sourceKey} within={wrapper} />
    </ViewerBoundary> : null}
  </div>
}

/**
 * Gắn bản nhúng vào `container`: đặt `window.__lmEmbed` ngay (app gửi lệnh bằng hàm này) rồi báo `ready`. Lệnh hợp lệ đầu tiên tải từ
 * điển của ngôn ngữ trong lệnh rồi mới gắn cây React; lệnh tới trong lúc đó chỉ cập nhật điều cần vẽ. Lệnh sai dạng bị bỏ qua. Trả hàm gỡ.
 */
export function installEmbed(container: HTMLElement): () => void {
  const store = createViewStore()
  let root: Root | null = null
  let starting = false
  let disposed = false

  const mount = () => {
    if (disposed) return
    root = createRoot(container)
    root.render(<I18nProvider><MemoryRouter><EmbedRoot store={store} /></MemoryRouter></I18nProvider>)
  }

  window.__lmEmbed = (raw) => {
    try {
      const command = parseEmbedCommand(raw)
      if (command === null) return
      store.set(embedViewOf(command, store.get()))
      if (starting) return
      starting = true
      // Tải từ điển hỏng thì vẫn vẽ (bằng tiếng Việt): khung 3D quan trọng hơn chữ trên nó
      loadLocale(command.locale).catch(() => undefined).then(mount)
        .catch(() => postEmbedEvent({ kind: 'unavailable', reason: 'error' }))
    } catch {
      postEmbedEvent({ kind: 'unavailable', reason: 'error' })
    }
  }
  postEmbedEvent({ kind: 'ready' })

  return () => {
    disposed = true
    delete window.__lmEmbed
    root?.unmount()
  }
}
