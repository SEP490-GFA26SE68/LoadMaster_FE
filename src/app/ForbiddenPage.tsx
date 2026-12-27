import { House } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/AuthProvider'
import { ROLE_HOME } from '@/features/auth/landing'
import { useT, type MessageKey } from '@/lib/i18n'
import { isPlatformRole, type Role } from '@/types/user'
import { ErrorScreen } from './ErrorScreen'

/** Câu chỉ người giúp được theo vai trò; quản trị hệ thống không có ai cao hơn để hỏi. */
function helpKey(role: Role): MessageKey | null {
  if (role === 'systemAdmin') return null
  if (role === 'companyAdmin') return 'notFound.forbiddenHelp.companyAdmin'
  return isPlatformRole(role) ? 'notFound.forbiddenHelp.platform' : 'notFound.forbiddenHelp.staff'
}

/** 403 (D-41): người đăng nhập không có quyền mở màn này. Nút về màn chính của vai trò — không để người dùng kẹt. */
export function ForbiddenPage() {
  const t = useT()
  const { user } = useAuth()
  const help = user ? helpKey(user.role) : null
  return (
    <ErrorScreen
      code="403"
      mascot="error"
      title={t('notFound.forbiddenTitle')}
      description={[t('notFound.forbiddenDescription', { role: user ? t(`roles.${user.role}`) : '' }), help && t(help)].filter(Boolean).join(' ')}
      actions={
        <Button variant="primary" asChild>
          <Link to={user ? ROLE_HOME[user.role] : '/dang-nhap'}>
            <House aria-hidden strokeWidth={1.5} />
            {t('notFound.backHome')}
          </Link>
        </Button>
      }
    />
  )
}
