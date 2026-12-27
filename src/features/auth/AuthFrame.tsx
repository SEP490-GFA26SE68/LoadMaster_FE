import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/brand/Logo'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { AUTH_SMALL_BUTTON } from './auth-controls'
import { PUBLIC_PRIVACY, PUBLIC_TERMS } from './landing'
import { YardScene } from './yard/YardScene'
import './auth.css'

/**
 * Khung "sân kho" của Đăng nhập và Đặt mật khẩu mới: tấm trắng đặc 500 px bên trái, cảnh kho phủ hết phần còn lại. Dưới 1.024 px cảnh là
 * dải 230 px trên cùng, logo và nút ngôn ngữ nằm trên dải đó. Đầu và chân tấm nằm ngoài `<main>`: `main` chỉ có việc của màn.
 */
export function AuthFrame({ back, children }: { back: { to: string; label: string }; children: ReactNode }) {
  const t = useT()
  return (
    <div className="relative grid min-h-dvh grid-rows-[230px_1fr] bg-bg lg:grid-cols-[500px_minmax(0,1fr)] lg:grid-rows-1 lg:bg-canvas-1">
      <div className="auth-panel z-1 flex min-w-0 flex-col bg-bg px-5 py-6 text-text max-lg:row-start-2 lg:px-14 lg:pt-8 lg:pb-6.5">
        <header className="flex flex-none items-center justify-between gap-3 max-lg:absolute max-lg:inset-x-5 max-lg:top-4">
          <span role="img" aria-label="LoadMaster">
            <Logo decorative size="sm" className="hidden lg:inline-flex" />
            <Logo decorative size="sm" tone="dark" className="lg:hidden" />
          </span>
          <LanguageSwitch className="max-lg:[&>svg]:text-sky-text pointer-coarse:[&_button]:size-14 pointer-coarse:[&_button]:text-body-lg" />
        </header>

        <main className="my-auto flex w-full flex-col py-5.5 max-lg:mx-auto max-lg:max-w-120 max-lg:pt-0">{children}</main>

        <footer className="flex flex-none flex-wrap items-center justify-between gap-1 max-lg:mx-auto max-lg:w-full max-lg:max-w-120">
          <Button asChild variant="secondary" className={cn(AUTH_SMALL_BUTTON, 'auth-back')}>
            <Link to={back.to}>
              <ChevronLeft aria-hidden strokeWidth={1.75} />
              {back.label}
            </Link>
          </Button>
          <span className="flex">
            <Button asChild variant="ghost" className={AUTH_SMALL_BUTTON}>
              <Link to={PUBLIC_PRIVACY}>{t('auth.login.privacy')}</Link>
            </Button>
            <Button asChild variant="ghost" className={AUTH_SMALL_BUTTON}>
              <Link to={PUBLIC_TERMS}>{t('auth.login.terms')}</Link>
            </Button>
          </span>
        </footer>
      </div>

      <YardScene className="max-lg:row-start-1" />
    </div>
  )
}
