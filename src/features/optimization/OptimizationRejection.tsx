import { Link } from 'react-router'

import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { dataErrorMessage, useT } from '@/lib/i18n'

import { capacityRejectionOf, isCapacityRejection, issuesOf } from './capacity-check'
import { CapacityFixes, CapacityIssueList } from './CapacityCard'
import { isOrientationRejection, orientationRejectionOf } from './orientation-rejection'

/** Số mã kiện liệt kê; còn lại gói vào "và n kiện khác". */
const SHOWN_CODES = 5
const POOL_PATH = '/kien-hang'

/** Mở một kiện ở Kho kiện: ô tìm của màn (`?q=`) theo mã in trên nhãn — Kho kiện máy chủ không có tham số mở thẳng chi tiết. */
const packagePath = (code: string) => `${POOL_PATH}?q=${encodeURIComponent(code)}`

/** Người xem mở được Kho kiện không (cùng quyền với route `/kien-hang`); ngoài `AuthProvider` thì không. */
function useCanOpenPool(): boolean {
  return can(useAuthSafe()?.user?.role, 'packages.view')
}

/**
 * Lời từ chối dứt khoát của lần tạo chạy tối ưu (máy chủ). `PACKAGE_ORIENTATION_INVALID`: số kiện sai Hướng đặt, tối đa năm mã kiện — mỗi mã
 * mở kiện đó ở Kho kiện khi người xem có quyền —, rồi "và n kiện khác"; tham số sai dạng thì một câu chung. `MUST_LOAD_EXCEEDS_VEHICLE`: hàng
 * bắt buộc xếp vượt sức chở của xe — các số của `errors` (cùng dạng kiểm sức chở) kèm cách sửa; đọc không được thì câu của app. Lời từ chối
 * khác: câu của app.
 */
export function OptimizationRejection({ error }: { error: unknown }) {
  const t = useT()
  if (isCapacityRejection(error)) return <CapacityRejectionBanner error={error} />
  if (!isOrientationRejection(error)) return <p role="alert" className="text-body text-danger">{dataErrorMessage(error, t)}</p>
  return <OrientationRejectionBanner error={error} />
}

function OrientationRejectionBanner({ error }: { error: unknown }) {
  const t = useT()
  const canOpen = useCanOpenPool()
  const rejection = orientationRejectionOf(error)
  const shown = rejection?.packageCodes.slice(0, SHOWN_CODES) ?? []
  const rest = rejection ? rejection.invalidCount - shown.length : 0
  return (
    <Banner tone="danger" role="alert">
      <div data-orientation-rejection className="flex flex-col gap-2">
        <p className="font-medium">
          {rejection
            ? t('optimization.backend.action.orientation.title', { count: rejection.invalidCount })
            : t('optimization.backend.action.orientation.generic')}
        </p>
        <p>{t('optimization.backend.action.orientation.fix')}</p>
        {shown.length === 0 ? null : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-small text-ink-2">{t('optimization.backend.action.orientation.packages')}:</span>
            <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0" aria-label={t('optimization.backend.action.orientation.packages')}>
              {shown.map((code, index) => (
                <li key={`${code}-${index}`} className="font-mono tabular-nums">
                  {canOpen ? <Link className="text-primary underline" to={packagePath(code)}>{code}</Link> : code}
                </li>
              ))}
            </ul>
            {rest > 0 ? <span className="text-small text-ink-2">{t('optimization.backend.action.orientation.more', { count: rest })}</span> : null}
          </div>
        )}
        {canOpen && shown.length === 0 ? <OpenPoolButton /> : null}
      </div>
    </Banner>
  )
}

function OpenPoolButton() {
  const t = useT()
  return (
    <div>
      <Button variant="secondary" size="sm" asChild>
        <Link to={POOL_PATH}>{t('optimization.backend.action.orientation.openPool')}</Link>
      </Button>
    </div>
  )
}

/**
 * Lần chạy kết thúc với `PACKING_PROFILE_ORIENTATION_INVALID` (dịch vụ tối ưu không đọc được Hướng đặt của kiện): một câu bảo kiểm ô
 * "Hướng đặt" ở Kho kiện, kèm nút mở Kho kiện khi người xem có quyền.
 */
export function OrientationJobBanner() {
  const t = useT()
  const canOpen = useCanOpenPool()
  return (
    <Banner tone="warning" action={canOpen ? <OpenPoolButton /> : undefined}>
      {t('optimization.backend.action.rejected')}
    </Banner>
  )
}

/** Lời từ chối `MUST_LOAD_EXCEEDS_VEHICLE`: không job, không credit; các issue chặn với số của máy chủ, rồi cách sửa. */
function CapacityRejectionBanner({ error }: { error: unknown }) {
  const t = useT()
  const check = capacityRejectionOf(error)
  if (check === null) return <p role="alert" className="text-body text-danger">{dataErrorMessage(error, t)}</p>
  return (
    <Banner tone="danger" role="alert">
      <div data-capacity-rejection className="flex flex-col gap-2">
        <p className="font-medium">
          {check.vehicleName ? t('capacityCheck.rejection.title', { vehicle: check.vehicleName }) : t('capacityCheck.rejection.titleNoVehicle')}
        </p>
        <CapacityIssueList check={check} codes={issuesOf(check, 'BLOCKING')} />
        <CapacityFixes />
      </div>
    </Banner>
  )
}
