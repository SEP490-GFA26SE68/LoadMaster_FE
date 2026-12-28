import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

import { I18nProvider } from '@/lib/i18n'

import { NewCustomerFields } from './NewCustomerFields'

const EMPTY = { name: '', contactPhone: '', address: '' }

test('Enter trong khối khách hàng lưu khách, không gửi form yêu cầu giao bao ngoài', async () => {
  const user = userEvent.setup()
  const outer = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
  const save = vi.fn()
  render(
    <I18nProvider>
      <form onSubmit={outer}>
        <NewCustomerFields defaultValues={EMPTY} onSave={save} onCancel={vi.fn()} pending={false} error={null} />
        <button type="submit">Gửi</button>
      </form>
    </I18nProvider>,
  )
  await user.type(screen.getByRole('textbox', { name: 'Tên khách hàng' }), 'Vải Thành Đạt')
  await user.type(screen.getByRole('textbox', { name: 'Số điện thoại liên hệ' }), '0901234567')
  await user.type(screen.getByRole('textbox', { name: 'Địa chỉ khách hàng' }), 'KCN Sóng Thần{Enter}')
  await waitFor(() => expect(save).toHaveBeenCalledWith({ name: 'Vải Thành Đạt', contactPhone: '0901234567', address: 'KCN Sóng Thần' }))
  expect(outer).not.toHaveBeenCalled()
})

test('huỷ trả lại chữ đang gõ để mở lại khối vẫn còn', async () => {
  const user = userEvent.setup()
  const cancel = vi.fn()
  render(<I18nProvider><NewCustomerFields defaultValues={EMPTY} onSave={vi.fn()} onCancel={cancel} pending={false} error={null} /></I18nProvider>)
  await user.type(screen.getByRole('textbox', { name: 'Tên khách hàng' }), 'Vải')
  await user.click(screen.getByRole('button', { name: 'Huỷ' }))
  expect(cancel).toHaveBeenCalledWith({ ...EMPTY, name: 'Vải' })
})
