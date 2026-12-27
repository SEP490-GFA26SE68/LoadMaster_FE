import { render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { RegistrationOtpForm } from './RegistrationOtpForm'

const view = (busy: 'submit' | 'resend' | null, cooldown = 0) => (
  <I18nProvider>
    <RegistrationOtpForm
      inputId="ma"
      email="ad***@toancau.vn"
      submitLabel="Xác nhận"
      submittingLabel="Đang kiểm mã"
      busy={busy}
      cooldown={cooldown}
      onResend={vi.fn()}
      onBack={vi.fn()}
      onSubmit={vi.fn()}
    />
  </I18nProvider>
)

it.each(['submit', 'resend'] as const)('chờ máy chủ xong (%s): con trỏ về ô mã để gõ tiếp', async (busy) => {
  const { rerender } = render(view(null))
  screen.getByRole('button', { name: 'Gửi lại mã' }).focus()
  rerender(view(busy))
  // Gửi lại xong thì nút đó khoá 60 giây, tiêu điểm không ở lại được
  rerender(view(null, busy === 'resend' ? 60 : 0))
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Mã xác nhận 6 số' })).toHaveFocus())
})
