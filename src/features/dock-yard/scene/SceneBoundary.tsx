import { Component, type ReactNode } from 'react'

/** Cảnh lỗi hoặc không tải được chunk thì bỏ cảnh; bản chữ của trang không bị ảnh hưởng. Đổi ngày (đổi `key`) là thử lại. */
export class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    return this.state.failed ? null : this.props.children
  }
}
