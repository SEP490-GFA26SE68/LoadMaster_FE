import { screen } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'

/** Mức lương nằm trong hộp thoại: mở nó trước khi đọc form hay các phiên bản đã lưu. */
export async function openRateDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /^(Sửa|Thiết lập) mức lương$/ }))
  return screen.findByRole('dialog', { name: /mức lương/i })
}
