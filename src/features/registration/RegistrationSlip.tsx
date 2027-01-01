import type { ReactNode } from 'react'
import { useT } from '@/lib/i18n'
import type { GuestInfoValues } from './company-info-form'

type SlipCompany = Pick<GuestInfoValues, 'companyName' | 'taxCode' | 'fullName' | 'email'>

/** Phiếu tóm tắt cạnh biểu mẫu đăng ký: phần công ty ghi ngay điều đang gõ, dưới đường xé là gói và tiền, chân phiếu nói lúc nào trả. */
export function RegistrationSlip({ company, children, note }: { company?: SlipCompany; children: ReactNode; note: string }) {
  const t = useT()
  return (
    <aside aria-labelledby="phieu-dang-ky" className="self-start overflow-hidden rounded-lg border border-border bg-bg shadow-card lg:sticky lg:top-6">
      <div className="px-6 pt-6 pb-5">
        <h2 id="phieu-dang-ky" className="font-display text-h3 font-bold text-ink-strong font-stretch-112%">
          {t('guestRegistration.slip.title')}
        </h2>
        {company ? <SlipCompanyLines company={company} /> : null}
        <div aria-hidden className="registration-tear" />
        {children}
      </div>
      <p className="border-t border-line-soft bg-n-50 px-6 py-3.5 text-small text-text-3 max-lg:text-body-lg pointer-coarse:text-body-lg">{note}</p>
    </aside>
  )
}

function SlipCompanyLines({ company }: { company: SlipCompany }) {
  const t = useT()
  const name = company.companyName.trim()
  const admin = company.fullName.trim()
  return (
    <div className="mt-3.5 flex flex-col gap-1.5 text-body text-ink-2 max-lg:text-body-lg pointer-coarse:text-body-lg">
      <SlipLine filled={name !== ''} width="w-4/5">
        <strong className="text-body-lg font-semibold text-ink-strong">{name}</strong>
      </SlipLine>
      <SlipLine filled={company.taxCode !== ''} width="w-3/5">
        {t('guestRegistration.slip.taxCode')} <span className="font-mono tabular-nums">{company.taxCode}</span>
      </SlipLine>
      <SlipLine filled={admin !== ''} width="w-7/10">
        {t('guestRegistration.slip.admin', { name: admin })}
      </SlipLine>
      <SlipLine filled={company.email.trim() !== ''} width="w-1/2">
        {company.email.trim()}
      </SlipLine>
    </div>
  )
}

/** Một dòng của phiếu; chưa nhập thì là vạch xám giữ chỗ. */
export function SlipLine({ filled, width, children }: { filled: boolean; width: string; children: ReactNode }) {
  return filled ? (
    <span className="min-w-0 break-words">{children}</span>
  ) : (
    <span aria-hidden className={`my-1.5 block h-2.5 rounded-xs bg-n-100 ${width}`} />
  )
}
