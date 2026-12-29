import { Link } from 'react-router'
import { Banner } from '@/components/Banner'
import { TierChip } from '@/components/plan/TierChip'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { useCan } from '@/features/auth/useCan'
import { useSubscriptionQuery } from '@/features/billing/useBillingQuery'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { isPlatformRole, type User } from '@/types/user'
import { ProfileCard, ProfileFacts, type ProfileFact } from './ProfileCard'
import { PROFILE_LINK } from './profile-styles'
import { useOwnCompanyQuery } from './useOwnCompanyQuery'

/** Trạng thái công ty của máy chủ đã có nhãn; mã khác đọc là "Không rõ", không hiện mã thô. */
const COMPANY_STATUSES = ['ACTIVE', 'SUSPENDED', 'EXPIRED'] as const

/**
 * Công ty của người đang đăng nhập; tài khoản nền tảng không thuộc công ty nào nên không có thẻ. Đăng nhập bằng máy chủ thì đọc ngay từ
 * hồ sơ `/api/users/me` (không gọi thêm), kho mẫu thì từ công ty của phiên. Quản trị công ty có lối tới màn Thông tin công ty.
 */
export function ProfileCompanyCard({ user }: { user: User }) {
  const { source } = useAuth()
  const t = useT()
  if (isPlatformRole(user.role)) return null

  const workRegion: ProfileFact = {
    label: t('admin.users.form.workRegion'),
    value: user.role === 'companyManager'
      ? t('admin.users.form.companyWide')
      : user.region ? t('admin.users.form.regionOption', { region: user.region }) : t('profile.company.regionUnassigned'),
  }
  if (source === 'mock') return <MockCompanyCard workRegion={workRegion} />
  if (!user.companyName) return null
  const status = COMPANY_STATUSES.find((item) => item === user.companyStatus)
  const statusText = status ? t(`companies.server.status.${status}`) : t('companies.server.statusUnknown')
  return (
    <CompanyCard
      facts={[
        { label: t('companyProfile.form.name'), value: user.companyName },
        { label: t('companyProfile.identity.code'), value: user.companyCode },
        { label: t('companyProfile.identity.taxCode'), value: user.companyTaxCode },
        { label: t('companyProfile.form.billingEmail'), value: user.companyBillingEmail },
        { label: t('profile.company.status'), value: user.companyStatus ? statusText : undefined },
        workRegion,
      ]}
    />
  )
}

function MockCompanyCard({ workRegion }: { workRegion: ProfileFact }) {
  const t = useT()
  const { data: company, error } = useOwnCompanyQuery()
  if (company === null) return null
  return (
    <CompanyCard
      problem={error ? dataErrorMessage(error, t) : undefined}
      facts={
        company && [
          { label: t('companyProfile.form.name'), value: company.name },
          { label: t('companyProfile.identity.code'), value: company.id },
          { label: t('companyProfile.form.address'), value: company.address },
          { label: t('companyProfile.form.phone'), value: company.phone },
          workRegion,
        ]
      }
    />
  )
}

/**
 * Hạng gói của công ty, chỉ cho quản trị công ty: máy chủ không cho vai trò khác đọc gói. Cùng truy vấn với dòng "Gói cước" của thẻ
 * Công việc nên không gọi thêm; chưa có gói hoặc gói đã hết hạn thì không có nhãn.
 */
function CompanyTier() {
  const t = useT()
  const current = useSubscriptionQuery().data?.current
  if (!current || current.subscription.status === 'EXPIRED') return null
  return <TierChip tier={current.plan.algorithmTier}>{t(`common.planTiers.${current.plan.tier}`)}</TierChip>
}

/** Năm dòng nhãn trên giá trị, cùng nhịp với `ProfileFacts`: thẻ không cao thêm khi dữ liệu về. */
function CompanyFactsSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      {['w-3/4', 'w-24', 'w-28', 'w-4/5', 'w-2/3'].map((width) => (
        <span key={width} className="flex h-9.5 flex-col justify-around">
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className={cn('h-3.5', width)} />
        </span>
      ))}
    </div>
  )
}

/** Chưa có `facts` là đang tải; có `problem` thì chỉ thẻ này báo lỗi, phần còn lại của màn vẫn dùng được. */
function CompanyCard({ facts, problem }: { facts: readonly ProfileFact[] | undefined; problem?: string | undefined }) {
  const t = useT()
  const can = useCan()
  const canOpen = can('companyProfile.manage')
  return (
    <ProfileCard title={t('profile.company.title')} aside={can('billing.manage') ? <CompanyTier /> : null} className="flex flex-col gap-3">
      {problem ? <Banner tone="danger">{problem}</Banner> : facts ? <ProfileFacts facts={facts} /> : <CompanyFactsSkeleton />}
      {canOpen ? (
        <Link to="/cong-ty" className={PROFILE_LINK}>
          {t('profile.company.open')}
        </Link>
      ) : null}
    </ProfileCard>
  )
}
