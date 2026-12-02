import { LanguageSwitch } from '@/components/LanguageSwitch'
import { useT } from '@/lib/i18n'
import { ProfileCard } from './ProfileCard'
import { SECTION_TEXT } from './profile-styles'

/** Tuỳ chọn của người dùng trong tab này: ngôn ngữ giao diện. */
export function ProfilePreferencesCard() {
  const t = useT()
  return (
    <ProfileCard title={t('profile.preferences.title')} className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="m-0 font-medium text-ink-1">{t('profile.preferences.language')}</p>
        <p className={`m-0 text-small text-ink-3 ${SECTION_TEXT}`}>{t('profile.preferences.languageHint')}</p>
      </div>
      <LanguageSwitch className="pointer-coarse:[&_button]:size-14 pointer-coarse:[&_button]:text-body-lg" />
    </ProfileCard>
  )
}
