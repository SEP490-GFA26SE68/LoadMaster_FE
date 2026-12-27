import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { SKY_FOCUS } from './sky-focus'

type Crumb = { label: string; to?: string; mono?: boolean }
type BackLink = { to: string; label: string; touch?: boolean }

/**
 * Thanh tiêu đề của màn trong khung ứng dụng, nằm trên **dải trời** V2.3 (`ChuyenHang.jpg`, `v3.css` `.page-head`): tiêu đề Archivo
 * 700 32px rộng 112 % chữ trắng, một dòng mô tả `--sky-text-3`, hành động ở phải; `children` (tab của màn) nằm trong dải, dưới tiêu đề.
 *
 * - Tiêu đề là `<h1>` chỉ chứa chữ tiêu đề: tên truy cập giữ đúng chữ, test đọc tiêu đề bằng `exact: true` không đổi.
 * - Hành động nằm trong cùng `<header>` với tiêu đề — test tìm nút theo `heading.closest('header')`. Trên dải trời, nút phụ dùng
 *   `variant="glass"`; nút chính giữ gradient cyan.
 * - `meta` là số đếm hoặc mã đi kèm tiêu đề (mono, nhỏ); `description` ẩn dưới 768 px.
 * - Nội dung của màn bắt đầu dưới dải trời, không đè lên dải: vùng cuộn có lề trên 24 px (`py-6`).
 *
 * - `crumbs`: đường dẫn nhỏ phía trên tiêu đề ("Chuyến hàng / TRIP-2026-0914"); mục có `to` là liên kết, mục cuối là chỗ đang đứng.
 * - `back`: nút kính 36 px (48 px cảm ứng) cạnh tiêu đề, thẳng hàng với `<h1>` (nằm ngoài nó). Màn không truyền `back` mà có `crumbs` thì
 *   nút tự trỏ về mục cuối của đường dẫn có liên kết, tên "Quay lại <mục đó>" (`backTarget`); truyền `back` thì nó thắng, `false` thì tắt.
 * - `badge`: chip đứng cạnh tiêu đề (trạng thái chuyến), nằm ngoài `<h1>` để tên truy cập của tiêu đề giữ đúng chữ.
 *
 * V2.3 cho phép tiêu đề là dữ liệu (tên tuyến ở Chi tiết chuyến, `ChiTietChuyen.jpg`). Thanh 56 px của Planner vẫn là header riêng.
 */
export function PageHero({
  title,
  meta,
  description,
  actions,
  back,
  crumbs,
  badge,
  children,
}: {
  title: string
  meta?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  back?: BackLink | false
  crumbs?: readonly Crumb[]
  badge?: ReactNode
  children?: ReactNode
}) {
  const t = useT()
  const crumbsLabel = t('pageHero.breadcrumb')
  const target = back === undefined ? backTarget(crumbs, (place) => t('pageHero.backTo', { place })) : back || null
  // Có nút quay lại thì khối tiêu đề là lưới hai cột: nút ở cột trái, cùng hàng với tiêu đề; đường dẫn và mô tả thẳng cột với tiêu đề
  const rows = ROWS[crumbs?.length ? 'withCrumbs' : 'plain']
  const place = (row: keyof typeof rows) => (target ? cn('col-start-2', rows[row]) : undefined)
  return (
    <header
      className={cn(
        'sky flex flex-none flex-col px-shell pt-4 max-sm:px-4',
        children ? 'pb-0' : 'pb-6',
      )}
    >
      {/* Hẹp hơn 1.024 px hành động xuống hàng riêng; hẹp hơn 1.280 px tiêu đề được xuống dòng — không bao giờ chui dưới nút */}
      <div className="flex min-w-0 items-end gap-4 max-lg:flex-col max-lg:items-stretch max-lg:gap-3">
        <div className={cn('grid min-w-0 flex-1 gap-y-2', target ? 'grid-cols-[auto_minmax(0,1fr)] gap-x-4' : 'grid-cols-[minmax(0,1fr)]')}>
          {target ? (
            <Button
              variant="glass"
              size={target.touch ? 'touch' : 'icon'}
              aria-label={target.label}
              title={target.label}
              className={cn(SKY_FOCUS, 'col-start-1 self-center', target.touch ? 'w-14 px-0' : 'pointer-coarse:-my-1.5 pointer-coarse:size-12', rows.title)}
              asChild
            >
              <Link to={target.to}>
                <ChevronLeft strokeWidth={1.5} aria-hidden />
              </Link>
            </Button>
          ) : null}

          {crumbs?.length ? (
            <nav aria-label={crumbsLabel} className={cn('flex min-w-0 items-center gap-2 text-small text-sky-text-3', place('crumbs'))}>
              {crumbs.map((crumb, index) => (
                <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-2">
                  {index > 0 ? <span aria-hidden>/</span> : null}
                  {crumb.to ? (
                    <Link to={crumb.to} className={cn('truncate rounded-sm hover:text-sky-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300', crumb.mono && 'font-mono text-caption text-cyan-200')}>
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className={cn('truncate', crumb.mono && 'font-mono text-caption text-cyan-200')}>{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          ) : null}
          <div className={cn('flex min-w-0 items-baseline gap-3 max-lg:flex-wrap max-lg:gap-y-1.5', place('title'))}>
            <h1 className="font-display text-display leading-[1.1] font-bold tracking-[-0.5px] text-sky-text max-xl:min-w-0 max-xl:leading-[1.2] xl:whitespace-nowrap font-stretch-112%">
              {title}
            </h1>
            {badge ? <span className="flex-none self-center">{badge}</span> : null}
            {meta ? <span className="truncate font-mono text-caption text-sky-text-3">{meta}</span> : null}
          </div>
          {description ? <p className={cn('hidden truncate text-body text-sky-text-3 md:block', place('description'))}>{description}</p> : null}
        </div>

        {actions ? <div className="flex flex-none items-center gap-2.5 max-lg:flex-wrap">{actions}</div> : null}
      </div>

      {children ? <div className="-mx-5 mt-3 pb-4">{children}</div> : null}
    </header>
  )
}

/** Hàng của từng phần trong lưới hai cột (lớp viết đủ để Tailwind sinh được): có đường dẫn thì tiêu đề ở hàng 2. */
const ROWS = {
  withCrumbs: { crumbs: 'row-start-1', title: 'row-start-2', description: 'row-start-3' },
  plain: { crumbs: 'row-start-1', title: 'row-start-1', description: 'row-start-2' },
} as const

/** Đích của nút quay lại suy từ đường dẫn: mục cuối có liên kết (mục cuối thường là chỗ đang đứng, không có liên kết). */
function backTarget(crumbs: readonly Crumb[] | undefined, label: (place: string) => string): BackLink | null {
  const crumb = crumbs?.findLast((item) => item.to !== undefined)
  return crumb?.to === undefined ? null : { to: crumb.to, label: label(crumb.label) }
}
