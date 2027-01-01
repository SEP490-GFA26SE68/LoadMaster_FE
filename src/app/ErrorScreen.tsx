import type { ReactNode } from 'react'
import yardPhoto from '@/assets/auth/kho.webp'
import { Logo } from '@/components/brand/Logo'
import { Lumo, type LumoPose } from '@/components/brand/Lumo'
import { cn } from '@/lib/utils'

/**
 * Khung màn lỗi dùng chung (404, lỗi render, 403): chia đôi như màn đăng nhập — bên trái Lumo, chip mã ("404", "403" hay chữ "Lỗi"),
 * tiêu đề Archivo, một câu mô tả, nút; bên phải là sân kho (cùng ảnh với màn đăng nhập, chỉ để nhìn). Dưới 1.024 px ảnh thành dải ngang
 * trên nội dung. Lumo (LM-105): `notFound` (suy nghĩ) khi không có trang, `error` (ngạc nhiên) khi
 * lỗi hoặc thiếu quyền. Không có khối chi tiết kỹ thuật hay stack trace: người dùng cuối không cần, và nó lộ tên tệp của bản build.
 *
 * Ngoài khung ứng dụng có logo ở đầu cột chữ. Trong khung ứng dụng (403) thanh điều hướng đã có logo nên bỏ hàng đó.
 */
export function ErrorScreen({ code, mascot, title, description, actions, className }: {
  code: string
  mascot: LumoPose
  title: string
  description: string
  actions: ReactNode
  className?: string
}) {
  return (
    <main
      className={cn(
        'flex min-h-dvh min-w-0 flex-1 flex-col bg-bg in-[.app-shell]:min-h-0 in-[.app-shell]:overflow-auto lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_minmax(0,1fr)]',
        className,
      )}
    >
      <div className="flex flex-none items-center px-5 py-4 in-[.app-shell]:hidden lg:px-12 lg:py-6">
        <Logo size="sm" />
      </div>

      <div aria-hidden className="relative h-48 flex-none overflow-hidden bg-cyan-950 sm:h-64 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-auto lg:min-h-96">
        <img src={yardPhoto} alt="" width={1440} height={1080} className="absolute inset-0 size-full object-cover object-[50%_62%]" />
      </div>

      <div className="flex flex-1 flex-col justify-center px-5 py-8 lg:col-start-1 lg:row-start-2 lg:px-12 lg:pb-20 in-[.app-shell]:lg:row-span-2 in-[.app-shell]:lg:row-start-1 in-[.app-shell]:lg:pb-8">
        <div className="flex w-full max-w-120 flex-col items-start gap-6 lg:ml-auto lg:mr-[8%]">
          <Lumo pose={mascot} size="lg" className="max-lg:-mt-20 max-lg:relative" />
          <div className="flex flex-col items-start gap-3">
            <span className="rounded-sm bg-tint-slate px-2.5 py-0.5 font-mono text-caption font-semibold text-tint-slate-fg">{code}</span>
            <h1 className="font-display text-display font-bold tracking-[-0.3px] text-balance text-ink-strong font-stretch-106%">{title}</h1>
            <p className="text-body-lg text-pretty text-text-2">{description}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">{actions}</div>
        </div>
      </div>
    </main>
  )
}
