import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'

/** Lỗi của lần đăng nhập, ngay trên nút Đăng nhập; `children` là lối đi tiếp (đặt mật khẩu mới, thử lại). */
export function LoginError({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-badge-danger-border bg-badge-danger-bg px-3 py-2 text-body text-badge-danger-fg max-lg:text-body-lg pointer-coarse:text-body-lg"
    >
      <Lock aria-hidden className="mt-0.5 size-4 flex-none" strokeWidth={1.5} />
      <div className="flex flex-col gap-1">
        <p>{message}</p>
        {children}
      </div>
    </div>
  )
}
