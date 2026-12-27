import { render, renderHook, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { BrowserRouter, useLocation } from 'react-router'
import { expect, test, vi } from 'vitest'
import { JUST_APPROVED, useApprovedHere, useJustApproved } from './just-approved'

function Session() {
  const approved = useJustApproved()
  const { state, search } = useLocation()
  return <p>{`${approved ? 'approved' : 'plain'} ${JSON.stringify(state)} ${search}`}</p>
}

/** Đường dẫn thật của trình duyệt (`usr` là chỗ React Router cất state). */
const open = (state: unknown, children = <Session />) => {
  window.history.replaceState({ usr: state, key: 'k', idx: 0 }, '', '/chuyen/T/phuong-an?revision=R2')
  render(<BrowserRouter>{children}</BrowserRouter>)
}

test('a session opened by approving knows it, and leaves nothing for a reload to replay', async () => {
  open(JUST_APPROVED)
  expect(await screen.findByText('approved null ?revision=R2')).toBeInTheDocument()
})

test('any other way of opening a plan is a plain session and keeps its own state', () => {
  open({ from: '/chuyen' })
  expect(screen.getByText('plain {"from":"/chuyen"} ?revision=R2')).toBeInTheDocument()
})

test('leaving for another screen while the session is still opening is never undone', async () => {
  // Người dùng bấm sang màn khác đúng lúc phiên mới đang dựng: địa chỉ đã đổi, React chưa vẽ lại
  function Leave() {
    useEffect(() => window.history.pushState({ usr: null, key: 'n', idx: 1 }, '', '/chuyen/T/so-sanh'), [])
    return null
  }
  open(JUST_APPROVED, <><Leave /><Session /></>)
  expect(await screen.findByText(/^approved/)).toBeInTheDocument()
  expect(window.location.pathname).toBe('/chuyen/T/so-sanh')
})

test('approving the open plan is reported once, opening an approved plan is not', () => {
  const onApproved = vi.fn()
  const { rerender } = renderHook(({ approved }) => useApprovedHere(approved, onApproved), { initialProps: { approved: false } })
  expect(onApproved).not.toHaveBeenCalled()
  rerender({ approved: true })
  rerender({ approved: true })
  expect(onApproved).toHaveBeenCalledOnce()
  renderHook(() => useApprovedHere(true, onApproved))
  expect(onApproved).toHaveBeenCalledOnce()
})
