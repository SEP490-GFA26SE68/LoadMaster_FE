import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { Spinner } from '@/components/ui/Spinner'
import { useT } from '@/lib/i18n'
import { useRouteTitle } from '../route-title'

/** Layout của mỗi nhóm route: chờ chunk của màn và đặt tiêu đề tab theo `handle` của route (LM-100). */
export function RouteOutlet() {
  useRouteTitle()
  return (
    <Suspense fallback={<ScreenFallback />}>
      <Outlet />
    </Suspense>
  )
}

/** Chờ chunk của một màn. */
export function ScreenFallback() {
  const t = useT()
  return (
    <div className="flex flex-1 items-center justify-center p-8" role="status" aria-label={t('common.loadingScreen')}>
      <Spinner />
    </div>
  )
}
