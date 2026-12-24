import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'

/** Nút chính duy nhất của cảnh kết: có ngay từ đầu cảnh và nhận focus, để không ai phải chờ hoạt ảnh. */
export function ViewPlansLink({ to, onClick }: { to: string; onClick?: () => void }) {
  const t = useT()
  const link = useRef<HTMLAnchorElement>(null)
  useEffect(() => link.current?.focus(), [])
  return <Button asChild><Link ref={link} to={to} onClick={onClick}>{t('serverRun.viewPlans')}</Link></Button>
}
