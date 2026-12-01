import { Link } from 'react-router'
import { Banner } from '@/components/Banner'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { useCan } from '@/features/auth/useCan'
import { useCompanyProfileQuery } from '@/features/company-profile/useCompanyProfileQuery'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { isPlatformRole, type User } from '@/types/user'
import { ProfileCard, ProfileFacts, type ProfileFact } from './ProfileCard'
import { PROFILE_LINK } from './profile-styles'

/** Trạng thái công ty của máy chủ đã có nhãn; mã khác đọc là "Không rõ", không hiện mã thô. */
const COMPANY_STATUSES = ['ACTIVE', 'SUSPENDED', 'EXPIRED'] as const

/**
 * Công ty của người đang đăng nhập; tài khoản nền tảng không thuộc công ty nào nên không có thẻ. Đăng nhập bằng máy chủ thì đọc ngay từ
 * hồ sơ `/api/users/me` (không gọi thêm), kho mẫu thì từ công ty của phiên. Quản trị công ty có lối tới màn Thông tin công ty.
 */
export function ProfileCompanyCard({ user }: { user: User }) {
  const { source } = useAuth()
  if (isPlatformRole(user.role)) return null
  if (source === 'mock') return <MockCompanyCard />
  return user.companyName ? <ServerCompanyCard user={user} /> : null
}

function ServerCompanyCard({ user }: { user: User }) {
  const t = useT()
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
      ]}
    />
  )
}

function MockCompanyCard() {
  const t = useT()
  const { data, error } = useCompanyProfileQuery()
  const company = data?.source === 'mock' ? data.company : undefined
  return (
    <CompanyCard
      problem={error ? dataErrorMessage(error, t) : undefined}
      facts={
        company && [
          { label: t('companyProfile.form.name'), value: company.name },
          { label: t('companyProfile.identity.code'), value: company.id },
          { label: t('companyProfile.form.address'), value: company.address },
          { label: t('companyProfile.form.phone'), value: company.phone },
        ]
      }
    />
  )
}

/** Chưa có `facts` là đang tải; có `problem` thì chỉ thẻ này báo lỗi, phần còn lại của màn vẫn dùng được. */
function CompanyCard({ facts, problem }: { facts: readonly ProfileFact[] | undefined; problem?: string | undefined }) {
  const t = useT()
  const canOpen = useCan()('companyProfile.manage')
  return (
    <ProfileCard title={t('profile.company.title')} className="flex flex-col gap-3">
      {problem ? <Banner tone="danger">{problem}</Banner> : facts ? <ProfileFacts facts={facts} /> : <Skeleton className="h-24" />}
      {canOpen ? (
        <Link to="/cong-ty" className={PROFILE_LINK}>
          {t('profile.company.open')}
        </Link>
      ) : null}
    </ProfileCard>
  )
}
