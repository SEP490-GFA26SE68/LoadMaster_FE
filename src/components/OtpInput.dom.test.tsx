import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { OtpInput } from './OtpInput'

function Field({ error }: { error?: string }) {
  const [value, setValue] = useState('')
  return <OtpInput label="Mã xác nhận" value={value} onChange={setValue} error={error} />
}

test('the six boxes are one field: digits only, six at most, and a pasted code fills them all', async () => {
  const user = userEvent.setup()
  render(<Field />)
  const field = screen.getByRole('textbox', { name: 'Mã xác nhận' })
  // Một ô nhập thật: trình đọc màn hình không gặp sáu ô rời, và điện thoại tự điền mã được
  expect(screen.getAllByRole('textbox')).toHaveLength(1)
  expect(field).toHaveAttribute('autocomplete', 'one-time-code')
  expect(field).toHaveAttribute('inputmode', 'numeric')

  await user.type(field, '4a8')
  expect(field).toHaveValue('48')
  await user.clear(field)
  await user.click(field)
  await user.paste('482 913')
  expect(field).toHaveValue('482913')
  await user.type(field, '7')
  expect(field).toHaveValue('482913')
})

test('an error is read out with the field', () => {
  render(<Field error="Nhập đủ 6 chữ số của mã" />)
  const field = screen.getByRole('textbox', { name: 'Mã xác nhận' })
  expect(field).toBeInvalid()
  expect(field).toHaveAccessibleDescription('Nhập đủ 6 chữ số của mã')
})
