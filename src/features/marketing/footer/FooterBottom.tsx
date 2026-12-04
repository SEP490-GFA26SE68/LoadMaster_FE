import { ArrowUp } from 'lucide-react'
import { SKY_FOCUS } from '@/components/sky-focus'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { APP_VERSION } from '@/lib/app-version'
import { SITE_INFO } from '@/lib/site-info'
import { cn } from '@/lib/utils'
import { PUBLIC_TOUCH } from '../public-chrome'
import { scrollToPageTop } from './back-to-top'

/**
 * Hàng cuối của chân trang: bản quyền (năm theo đồng hồ của máy — truyền chuỗi để không nhóm số thành "2.026"), phiên bản của web, mã số thuế khi
 * `SITE_INFO` có, dòng ghi công thiết kế và nút "Lên đầu trang" — cùng một hàng ở mọi bề rộng (chữ bên trái tự xuống dòng), để chân trang
 * trên điện thoại không thêm một hàng chỉ cho nút.
 */
export function FooterBottom() {
  const t = useT()
  const year = String(new Date().getFullYear())
  return (
    <div className="flex items-center justify-between gap-4 border-t border-landing-hairline pt-6 lg:gap-10">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-small font-medium text-sky-text pointer-coarse:text-body-lg">
          <span>{t('landingFooter.copyright', { year, name: SITE_INFO.name })}</span>
          <span className="font-normal text-sky-text-3">{t('landingFooter.version', { version: APP_VERSION })}</span>
          {SITE_INFO.taxCode ? <span className="font-normal text-sky-text-3">{t('landingFooter.taxCode', { code: SITE_INFO.taxCode })}</span> : null}
        </p>
      </div>
      <Button variant="glass" className={cn('h-11 flex-none', PUBLIC_TOUCH, SKY_FOCUS)} onClick={scrollToPageTop} data-assistant-avoid>
        <ArrowUp aria-hidden strokeWidth={1.5} />
        {t('landingFooter.backToTop')}
      </Button>
    </div>
  )
}
