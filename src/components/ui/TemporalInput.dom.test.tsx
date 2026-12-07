import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { DateInput, MonthInput, TimeInput } from './TemporalInput'

function renderInput(element: React.ReactElement) {
  return render(<I18nProvider>{element}</I18nProvider>)
}

test('ngày gõ ngày / tháng / năm, ô tự chèn dấu gạch chéo và đưa ra ngày chuẩn', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  renderInput(<DateInput label="Hạn giao" onChange={onChange} />)
  const input = screen.getByLabelText('Hạn giao')
  expect(input).toHaveAttribute('placeholder', 'dd/mm/yyyy')

  await user.type(input, '08122026')
  expect(input).toHaveValue('08/12/2026')
  expect(onChange).toHaveBeenLastCalledWith('2026-12-08')
})

test('gõ dấu gạch chéo ngay sau dấu đã tự chèn không thành hai dấu', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  renderInput(<DateInput label="Ngày" onChange={onChange} />)
  const input = screen.getByLabelText('Ngày')
  await user.type(input, '08/12/2026')
  expect(input).toHaveValue('08/12/2026')
  expect(onChange).toHaveBeenLastCalledWith('2026-12-08')
})

test('chữ chưa thành ngày có thật thì giá trị rỗng, như ô của trình duyệt', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  renderInput(<DateInput label="Ngày" defaultValue="2026-12-08" onChange={onChange} />)
  const input = screen.getByLabelText('Ngày')
  expect(input).toHaveValue('08/12/2026')
  await user.clear(input)
  await user.type(input, '31/02/2026')
  expect(onChange).toHaveBeenLastCalledWith('')
})

test('giá trị đổi từ ngoài thì chữ đổi theo, gõ dở thì giữ chữ đang gõ', async () => {
  const user = userEvent.setup()
  function Host() {
    const [value, setValue] = useState('2026-12-08')
    return (
      <>
        <DateInput label="Ngày" value={value} onChange={setValue} />
        <button type="button" onClick={() => setValue('2027-01-05')}>
          Đặt lại
        </button>
      </>
    )
  }
  renderInput(<Host />)
  const input = screen.getByLabelText('Ngày')
  await user.clear(input)
  await user.type(input, '09/1')
  expect(input).toHaveValue('09/1')
  await user.click(screen.getByRole('button', { name: 'Đặt lại' }))
  expect(input).toHaveValue('05/01/2027')
})

test('ngày dán dạng chuẩn được viết lại khi rời ô', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  renderInput(<DateInput label="Ngày" onChange={onChange} />)
  const input = screen.getByLabelText('Ngày')
  await user.click(input)
  await user.paste('2026-12-08')
  expect(onChange).toHaveBeenLastCalledWith('2026-12-08')
  await user.tab()
  expect(input).toHaveValue('08/12/2026')
})

test('giờ là giờ 24 giờ, tháng là tháng / năm', async () => {
  const user = userEvent.setup()
  const onTime = vi.fn()
  const onMonth = vi.fn()
  renderInput(
    <>
      <TimeInput label="Giờ" onChange={onTime} />
      <MonthInput label="Tháng" onChange={onMonth} />
    </>,
  )
  await user.type(screen.getByLabelText('Giờ'), '1800')
  expect(screen.getByLabelText('Giờ')).toHaveValue('18:00')
  expect(onTime).toHaveBeenLastCalledWith('18:00')
  await user.type(screen.getByLabelText('Tháng'), '122026')
  expect(screen.getByLabelText('Tháng')).toHaveValue('12/2026')
  expect(onMonth).toHaveBeenLastCalledWith('2026-12')
})
