import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { useAuth } from '@/features/auth/AuthProvider'
import { assistantSession } from '@/features/marketing/assistant/assistant-session'
import { signedInKey } from '@/features/marketing/assistant/signed-in-key'
import { signedInAs } from '@/test/signed-in'
import { Providers } from './providers'

/**
 * Trợ lý Lumo biết ai đang đăng nhập từ **một** chỗ: `AssistantSignedIn`, đặt trong `Providers` ngay dưới `AuthProvider` — không từ các nút mở trợ lý
 * (mất đi khi người dùng chuyển giữa khung ứng dụng và màn toàn màn hình) và không từ cây route (không có ở trang công khai). Nên chỉ cần dựng
 * `Providers` quanh một nội dung bất kỳ, không cần router.
 */
const SLOW = { timeout: 8000 }

function SignOutButton() {
  const { signOut } = useAuth()
  return <button type="button" onClick={() => void signOut()}>Đăng xuất thử</button>
}

beforeEach(() => {
  sessionStorage.clear()
})

afterEach(() => {
  assistantSession.reset()
})

test('Providers tells the session who is signed in (id and email), around any content', async () => {
  const user = signedInAs('companyManager')

  render(<Providers><p>Một trang bất kỳ</p></Providers>)

  await waitFor(() => expect(assistantSession.signedIn()).toBe(signedInKey(user)), SLOW)
})

test('nobody signed in: the session is told nobody', async () => {
  render(<Providers><p>Trang công khai</p></Providers>)

  await screen.findByText('Trang công khai', {}, SLOW)
  expect(assistantSession.signedIn()).toBeNull()
})

test('signing out reaches the session', async () => {
  const user = signedInAs('warehouse')
  render(<Providers><SignOutButton /></Providers>)
  await waitFor(() => expect(assistantSession.signedIn()).toBe(signedInKey(user)), SLOW)

  await userEvent.setup().click(screen.getByRole('button', { name: 'Đăng xuất thử' }))

  await waitFor(() => expect(assistantSession.signedIn()).toBeNull(), SLOW)
})
