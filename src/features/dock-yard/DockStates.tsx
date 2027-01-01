import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Lumo, type LumoPose } from '@/components/brand/Lumo'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { dateOnly } from '@/features/trips/trip-dates'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { tripPath } from './dock-next-step'
import { useNearestYardDayQuery } from './useDockYardQuery'

const ROWS = [0, 1, 2, 3]
const ACTION = 'focus-visible:outline-cyan-300 pointer-coarse:h-14 pointer-coarse:text-body-lg'

/** Một câu, một lối ra, trên nền tối của sân. */
function DockMessage({ pose, title, children, action }: { pose: LumoPose; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 py-10 text-center sm:py-16">
      <Lumo pose={pose} size="lg" />
      <h2 className="font-display text-h2 font-bold text-balance text-sky-text">{title}</h2>
      {children ? <div className="text-body-lg text-pretty text-sky-text-2">{children}</div> : null}
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  )
}

/** Khung tối giữ chỗ cho cảnh trong lúc đọc chuyến và tải phần hình, để bảng chữ bên dưới không nhảy. */
export function DockFrame() {
  return <div aria-hidden className="yard-window" />
}

export function DockLoading() {
  const t = useT()
  return (
    <div role="status">
      <span className="sr-only">{t('dockYard.loading')}</span>
      <Skeleton dark className="mb-8 h-7 w-56" />
      {ROWS.map((row) => (
        <div key={row} className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-4 border-t border-border-dark py-5 sm:grid-cols-[7.5rem_minmax(0,1fr)_12rem]">
          <Skeleton dark className="h-9 w-full max-w-20" />
          <div>
            <Skeleton dark className="h-6 w-full max-w-72" />
            <Skeleton dark className="mt-2.5 h-4 w-40" />
          </div>
          <Skeleton dark className="h-7 w-32 max-sm:hidden" />
        </div>
      ))}
    </div>
  )
}

export function DockError({ error, isRetrying, onRetry }: { error: unknown; isRetrying: boolean; onRetry: () => void }) {
  const t = useT()
  return (
    <div role="alert">
      <DockMessage
        pose="error"
        title={t('dockYard.error.title')}
        action={<Button variant="glass" size="lg" loading={isRetrying} onClick={onRetry} className={ACTION}>{t('dockYard.error.retry')}</Button>}
      >
        {dataErrorMessage(error, t)}
      </DockMessage>
    </div>
  )
}

/** Ngày không có chuyến: nói ngày gần nhất có chuyến kèm nút sang đó. Không có chuyến nào cả thì dẫn về danh sách chuyến. */
export function DockEmpty({ day, onGoTo }: { day: string; onGoTo: (day: string) => void }) {
  const t = useT()
  const format = useFormat()
  const nearest = useNearestYardDayQuery(day, true)
  const dateText = (value: string) => format.date(dateOnly(value))
  const openTrips = (
    <Button asChild variant="glass" size="lg" className={ACTION}><Link to="/chuyen">{t('dockYard.empty.openTrips')}</Link></Button>
  )
  const found = nearest.data ?? null
  return (
    <DockMessage
      pose="empty"
      title={t('dockYard.empty.title', { date: dateText(day) })}
      action={
        nearest.isPending ? null
          : found !== null ? (
            <Button variant="glass" size="lg" onClick={() => onGoTo(found)} className={ACTION}>{t('dockYard.empty.nearest', { date: dateText(found) })}</Button>
          ) : openTrips
      }
    >
      <p role="status">
        {nearest.isPending ? t('dockYard.empty.searching')
          : found !== null ? t('dockYard.empty.nearestHint', { date: dateText(found) })
            : nearest.isError ? dataErrorMessage(nearest.error, t) : t('dockYard.empty.none')}
      </p>
    </DockMessage>
  )
}

export type MissingTrip = { readonly kind: 'searching' | 'notFound' | 'cancelled' | 'notHere' } | { readonly kind: 'error'; readonly error: unknown; readonly retry: () => void }

/** `?chuyen=` không dẫn tới cửa nào của ngày đang xem. */
export function DockMissing({ code, missing, onBack }: { code: string; missing: MissingTrip; onBack: () => void }) {
  const t = useT()
  if (missing.kind === 'searching') return <p role="status" className="py-16 text-center text-body-lg text-sky-text-2">{t('dockYard.missing.loading', { code })}</p>
  const back = <Button variant="glass" size="lg" onClick={onBack} className={ACTION}>{t('dockYard.focus.back')}</Button>
  switch (missing.kind) {
    case 'cancelled':
    case 'notHere':
      return (
        <DockMessage
          pose="empty"
          title={t(`dockYard.missing.${missing.kind}`, { code })}
          action={<>{back}<Button asChild variant="glass" size="lg" className={ACTION}><Link to={tripPath(code)}>{t('dockYard.actions.detail')}</Link></Button></>}
        >
          {t(`dockYard.missing.${missing.kind}Hint`)}
        </DockMessage>
      )
    case 'notFound':
      return <DockMessage pose="notFound" title={t('dockYard.missing.notFound', { code })} action={back}>{t('dockYard.missing.notFoundHint')}</DockMessage>
    case 'error':
      return (
        <DockMessage
          pose="error"
          title={t('dockYard.missing.error', { code })}
          action={<><Button variant="glass" size="lg" onClick={missing.retry} className={ACTION}>{t('dockYard.error.retry')}</Button>{back}</>}
        >
          {dataErrorMessage(missing.error, t)}
        </DockMessage>
      )
  }
}
