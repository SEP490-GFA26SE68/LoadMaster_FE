import { RotateCcw } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { CompanyProfileForm } from './CompanyProfileForm'
import { CompanyProfileIdentity } from './CompanyProfileIdentity'
import { useCompanyProfileQuery } from './useCompanyProfileQuery'

/**
 * Thông tin công ty `/cong-ty` (`companyProfile.manage`, quản trị công ty): form bên trái, sân kho mang biển tên công ty và những gì chỉ
 * quản trị hệ thống đổi được bên phải. Nối backend thì đọc, ghi `/api/company/profile`; không thì kho mẫu. Hẹp hơn 1.024 px thì dồn một
 * cột, tấm biển lên trên.
 */
export function CompanyProfilePage() {
  const t = useT()
  const query = useCompanyProfileQuery()
  const profile = query.data

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHero title={t('companyProfile.title')} description={t('pageHero.companyProfile')} />
      {profile !== undefined ? (
        <main className="min-h-0 flex-1 overflow-y-auto px-shell py-6 max-sm:px-4">
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-5">
            <CompanyProfileIdentity profile={profile} />
            <CompanyProfileForm key={profile.company.id} profile={profile} />
          </div>
        </main>
      ) : query.isError ? (
        <main className="min-h-0 flex-1 overflow-auto px-shell py-6">
          <EmptyState
            mascot="error"
            title={dataErrorMessage(query.error, t)}
            action={<Button variant="secondary" onClick={() => void query.refetch()}><RotateCcw strokeWidth={1.5} />{t('companyProfile.retry')}</Button>}
          />
        </main>
      ) : (
        <div role="status" aria-label={t('companyProfile.loading')} className="flex justify-center py-16"><Spinner /></div>
      )}
    </div>
  )
}
