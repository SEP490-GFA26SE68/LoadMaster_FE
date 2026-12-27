import { Button } from '@/components/ui/Button'
import { FooterTruck } from '@/features/marketing/footer/FooterTruck'
import { useT } from '@/lib/i18n'

/**
 * Nút chính của màn đăng nhập. Trong lúc chờ, nút đổi sang nền tối, chữ dồn trái và một xe tải chạy vào ở nửa phải thay cho vòng quay
 * (`auth.css`); giảm chuyển động thì xe đứng yên. Đang chờ thì nút khoá như nút `loading` thường.
 */
export function SignInButton({ busy }: { busy: boolean }) {
  const t = useT()
  return (
    <Button type="submit" variant="primary" block disabled={busy} aria-busy={busy} className="auth-submit h-12.5 text-body max-lg:h-14 max-lg:text-body-lg pointer-coarse:h-14 pointer-coarse:text-body-lg">
      <span className="relative">{busy ? t('auth.login.submitting') : t('auth.login.submit')}</span>
      {busy ? (
        <span aria-hidden className="auth-submit-road">
          <i />
          <FooterTruck tone="white" />
        </span>
      ) : null}
    </Button>
  )
}
