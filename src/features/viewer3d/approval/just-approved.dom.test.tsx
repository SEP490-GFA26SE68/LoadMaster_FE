import { render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { expect, test, vi } from 'vitest'
import { JUST_APPROVED, useApprovedHere, useJustApproved } from './just-approved'

function Session() {
  const approved = useJustApproved()
  const { state, search } = useLocation()
  return <p>{`${approved ? 'approved' : 'plain'} ${JSON.stringify(state)} ${search}`}</p>
}

const open = (state: unknown) => render(
  <MemoryRouter initialEntries={[{ pathname: '/chuyen/T/phuong-an', search: '?revision=R2', state }]}><Session /></MemoryRouter>)

test('a session opened by approving knows it, and leaves nothing for a reload to replay', async () => {
  open(JUST_APPROVED)
  expect(await screen.findByText('approved null ?revision=R2')).toBeInTheDocument()
})

test('any other way of opening a plan is a plain session and keeps its own state', () => {
  open({ from: '/chuyen' })
  expect(screen.getByText('plain {"from":"/chuyen"} ?revision=R2')).toBeInTheDocument()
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
