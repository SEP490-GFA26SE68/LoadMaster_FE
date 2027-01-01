import { Component, createRef, type ReactNode } from 'react'
import { EASE_STANDARD, motionAllowed } from '@/lib/motion'
import { cn } from '@/lib/utils'

/** Bằng `--dur-md`. */
const FOLD_MS = 250

interface FoldMotionProps {
  /** Trạng thái của nút gập (`FoldToggle`, `HistoryToggle`), ghép thành chuỗi khi khung có nhiều nút; chỉ khi nó đổi thì chiều cao mới chạy. */
  open: boolean | string
  className?: string
  children: ReactNode
}

interface Before {
  height: number
  hidden: ReadonlySet<Element>
}

/**
 * Khung của phần gập: chiều cao chạy từ mức cũ tới mức mới khi `open` đổi, cả mở lẫn đóng, rồi trả lại chiều cao tự nhiên (không còn
 * cắt vòng focus). Nội dung do nơi gọi vẽ như thường — thêm dòng vào danh sách, hay `hidden` ở khối con — nên phần đóng rời khỏi bàn phím
 * và trình đọc màn hình ngay, không chờ chuyển động. Riêng khối con **trực tiếp** vừa mang `hidden` còn được nhìn thấy, `inert`, tới khi
 * khung khép lại; danh sách bớt dòng thì chỗ trống khép lại.
 *
 * Là class vì cần `getSnapshotBeforeUpdate`: chiều cao cũ phải đo trước khi DOM đổi, kể cả khi bấm lại giữa chừng.
 */
export class FoldMotion extends Component<FoldMotionProps, object, Before | null> {
  private readonly root = createRef<HTMLDivElement>()
  private stop: (() => void) | null = null

  getSnapshotBeforeUpdate(previous: FoldMotionProps): Before | null {
    const root = this.root.current
    if (root === null || previous.open === this.props.open) return null
    const height = root.offsetHeight
    // Trước khi React ghi DOM: trả `hidden` về đúng điều React đang giữ.
    this.stop?.()
    return { height, hidden: new Set([...root.children].filter((child) => child.hasAttribute('hidden'))) }
  }

  componentDidUpdate(_previous: FoldMotionProps, _state: object, before: Before | null) {
    const root = this.root.current
    if (root === null || before === null || !motionAllowed()) return
    const height = root.offsetHeight
    if (height === before.height) return
    const leaving = [...root.children].filter((child) => child.hasAttribute('hidden') && !before.hidden.has(child))
    for (const child of leaving) {
      child.removeAttribute('hidden')
      child.setAttribute('inert', '')
    }
    root.style.overflowY = 'clip'
    const animation = root.animate([{ height: `${before.height}px` }, { height: `${height}px` }], { duration: FOLD_MS, easing: EASE_STANDARD })
    const stop = () => {
      if (this.stop !== stop) return
      this.stop = null
      animation.cancel()
      root.style.overflowY = ''
      for (const child of leaving) {
        child.setAttribute('hidden', '')
        child.removeAttribute('inert')
      }
    }
    this.stop = stop
    animation.onfinish = stop
  }

  componentWillUnmount() {
    this.stop?.()
  }

  render() {
    return (
      <div ref={this.root} className={cn('flow-root', this.props.className)}>
        {this.props.children}
      </div>
    )
  }
}
