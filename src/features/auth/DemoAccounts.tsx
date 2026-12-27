import { ChevronDown, ChevronRight, UsersRound } from 'lucide-react'
import { useId, useState } from 'react'
import { RoleBadge } from '@/components/RoleBadge'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { DEMO_GROUPS, DEMO_PASSWORD } from './auth.mock'

/**
 * Bảng tài khoản dùng thử, chỉ có ý nghĩa khi chạy dữ liệu mẫu: chia nhóm theo nền tảng và từng công ty (FE-0-03), mỗi dòng là một
 * vai trò — bấm thì điền email và mật khẩu vào form. Xoá component này cùng lúc với việc nối backend xác thực thật.
 *
 * Danh sách thu gọn sau nút "Tài khoản dùng thử" (đóng sẵn); chọn một tài khoản thì danh sách vẫn mở để thử vai trò khác. Từ 1.024 px
 * danh sách tự cuộn trong phần chiều cao còn lại của màn (tối thiểu 12 rem) nên trang đăng nhập không phải cuộn; hẹp hơn thì cao theo
 * nội dung và trang cuộn như thường. Dòng là nút `min-h-9` (cảm ứng: 64px, chữ 16px), tên truy cập là "vai trò + email".
 */
export function DemoAccounts({
  onPick,
}: {
  onPick: (email: string, password: string) => void
}) {
  const t = useT()
  const labelId = useId()
  const [open, setOpen] = useState(false)

  return (
    <div className="mt-5 flex flex-none flex-col gap-2">
      <Button
        variant="secondary"
        block
        aria-expanded={open}
        aria-controls={open ? `${labelId}-list` : undefined}
        onClick={() => setOpen((shown) => !shown)}
        className="justify-start max-lg:h-14 max-lg:text-body-lg pointer-coarse:h-14 pointer-coarse:text-body-lg"
      >
        <UsersRound aria-hidden strokeWidth={1.5} />
        {t('auth.demo.title')}
        <ChevronDown aria-hidden strokeWidth={1.5} className={cn('ml-auto transition-transform duration-(--dur-md)', open && 'rotate-180')} />
      </Button>

      {open ? (
        <div
          id={`${labelId}-list`}
          className="flex flex-col gap-2 rounded-lg border border-border bg-surface px-2 pt-2 pb-2.5 lg:max-h-[max(12rem,calc(100dvh-35.5rem))] lg:overflow-y-auto"
        >
          <span className="px-1.5 font-mono text-caption text-ink-3 pointer-coarse:text-body-lg">
            {t('auth.demo.password', { password: DEMO_PASSWORD })}
          </span>
          {DEMO_GROUPS.map((group) => (
            <div key={group.id} role="group" aria-labelledby={`${labelId}-${group.id}`} className="flex flex-col gap-0.5">
              <span id={`${labelId}-${group.id}`} className="px-1.5 pt-1 text-caption font-semibold text-ink-3 pointer-coarse:text-body">
                {group.company ?? t('auth.demo.platform')}
              </span>
              <ul className="m-0 flex list-none flex-col p-0">
                {group.hints.map((hint) => (
                  <li key={hint.email}>
                    <button
                      type="button"
                      onClick={() => onPick(hint.email, DEMO_PASSWORD)}
                      className="flex min-h-9 w-full items-center justify-between gap-3 rounded-md px-1.5 py-1 text-left pointer-coarse:flex-col pointer-coarse:items-start pointer-coarse:justify-center pointer-coarse:gap-1 pointer-coarse:py-2 transition-colors duration-(--dur-fast) ease-standard hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary pointer-coarse:min-h-16"
                    >
                      {/* Nhãn vai trò phóng lên 16px khi con trỏ là ngón tay (mục 10) — `RoleBadge` không có cỡ cảm ứng */}
                      <span className="flex min-w-0 pointer-coarse:[&>span]:min-h-7 pointer-coarse:[&>span]:text-body-lg">
                        <RoleBadge role={hint.role} />
                      </span>
                      <span className="flex min-w-0 items-center gap-1.5 pointer-coarse:w-full pointer-coarse:justify-between">
                        <span className="truncate font-mono text-caption text-ink-2 pointer-coarse:text-body">{hint.email}</span>
                        <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" strokeWidth={1.5} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
