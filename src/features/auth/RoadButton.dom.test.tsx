import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RoadButton } from './RoadButton'

const view = (busy: boolean) => (
  <>
    <input aria-label="Email" />
    <RoadButton busy={busy} busyLabel="Đang đăng nhập">
      Đăng nhập
    </RoadButton>
  </>
)
// Trình duyệt bỏ tiêu điểm của nút vừa bị khoá; jsdom thì giữ, và `blur()` của nút khoá không làm gì — mượn ô nhập để về `body`
const dropFocus = () =>
  act(() => {
    screen.getByLabelText('Email').focus()
    screen.getByLabelText('Email').blur()
  })
const press = () => fireEvent.click(screen.getByRole('button'))

describe('Nút chính có xe chạy', () => {
  it('chờ xong mà màn không đổi (máy chủ từ chối): tiêu điểm bàn phím về lại nút', () => {
    const { rerender } = render(view(false))
    screen.getByRole('button').focus()
    press()
    rerender(view(true))
    expect(screen.getByRole('button', { name: 'Đang đăng nhập' })).toBeDisabled()
    dropFocus()
    rerender(view(false))
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toHaveFocus()
  })

  it('không giành tiêu điểm: người dùng đã sang ô khác, hoặc lúc gửi tiêu điểm không ở nút', () => {
    const { rerender } = render(view(false))
    screen.getByRole('button').focus()
    press()
    rerender(view(true))
    screen.getByLabelText('Email').focus()
    rerender(view(false))
    expect(screen.getByLabelText('Email')).toHaveFocus()

    press() // Enter trong ô nhập: trình duyệt cũng bắn `click` ở nút gửi, tiêu điểm vẫn ở ô
    rerender(view(true))
    dropFocus()
    rerender(view(false))
    expect(document.body).toHaveFocus()
  })
})
