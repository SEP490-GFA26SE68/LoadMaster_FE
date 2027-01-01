import { LanguageSwitch } from '@/components/LanguageSwitch'
import { useT } from '@/lib/i18n'
import { ProfileCard } from './ProfileCard'

/** Tuỳ chọn của người dùng trong tab này: ngôn ngữ giao diện. */
export function ProfilePreferencesCard() {
  const t = useT()
  return (
    <ProfileCard title={t('profile.preferences.title')} className="flex flex-wrap items-center justify-between gap-3">
      <p className="m-0 min-w-0 font-medium text-ink-1">{t('profile.preferences.language')}</p>
      <LanguageSwitch className="pointer-coarse:[&_button]:size-14 pointer-coarse:[&_button]:text-body-lg" />
    </ProfileCard>
  )
}
