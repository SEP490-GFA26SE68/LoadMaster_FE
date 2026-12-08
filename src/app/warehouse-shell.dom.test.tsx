import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { signedInAs } from '@/test/signed-in'
import * as warehouseApi from '@/features/warehouse/warehouse-api'
import { routes } from './App'
import { Providers } from './providers'

beforeEach(() => { sessionStorage.clear(); signedInAs('warehouse') })
function open(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(<StrictMode><Providers><RouterProvider router={router} /></Providers></StrictMode>)
  return { ...view, router }
}
const ready = () => screen.findByRole('button', {name:'Tài khoản Lê Văn Hải'}, {timeout:8000})

test('warehouse landing has one shared navigation and logout only inside account menu', async () => {
  const {container, router} = open()
  await screen.findByRole('heading', {name:'Tra cứu kiện'}, {timeout:8000})
  await ready()
  expect(router.state.location.pathname).toBe('/tra-cuu-kien')
  const nav = screen.getByRole('navigation')
  expect(within(nav).getAllByRole('link').map(link => link.textContent)).toEqual(['Tra cứu kiện','Kho','Xe trong kho','Kho kiện','Khách hàng','Phiếu lương'])
  expect(container.querySelectorAll('.app-shell')).toHaveLength(1)
  expect(screen.queryByRole('button', {name:'Đăng xuất'})).not.toBeInTheDocument()
  expect(screen.queryByRole('link', {name:'Về màn kho'})).not.toBeInTheDocument()
  await userEvent.click(await ready())
  const signOut = await screen.findByRole('menuitem', {name:'Đăng xuất'})
  expect(signOut).toBeInTheDocument()
  await userEvent.click(signOut)
  await screen.findByRole('heading', {name:/Đăng nhập/}, {timeout:8000})
  expect(router.state.location.pathname).toBe('/dang-nhap')
})

test('all warehouse routes keep the same shared shell, including existing loading deep links', async () => {
  const {container,router} = open('/kho')
  await screen.findByRole('heading', {name:'Chuyến cần xếp'}, {timeout:8000})
  const shell = container.querySelector('.app-shell')
  for (const path of ['/kho/xe','/kien-hang','/kho-khach-hang','/phieu-luong','/tra-cuu-kien','/kho?chuyen=TRIP-011']) {
    await act(async()=>{await router.navigate(path)})
    await ready()
    await waitFor(()=>expect(container.querySelector('.app-shell h1')).not.toBeNull(), {timeout:8000})
    expect(container.querySelector('.app-shell')).toBe(shell)
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
    expect(screen.queryByRole('button', {name:'Đăng xuất'})).not.toBeInTheDocument()
  }
  expect(await screen.findByRole('link', {name:'Thoát phiên xếp hàng'})).toHaveAttribute('href','/kho')
})

test('shared chrome and StrictMode do not duplicate warehouse trips query; query-only navigation keeps it mounted', async () => {
  const fetch = vi.spyOn(warehouseApi,'fetchWarehouseTrips')
  try {
    const {router} = open('/kho')
    await screen.findByRole('list', {name:'Đang xếp hàng'}, {timeout:8000})
    expect(fetch).toHaveBeenCalledTimes(1)
    await act(async()=>{await router.navigate('/kho?lang=en')})
    expect(fetch).toHaveBeenCalledTimes(1)
  } finally { fetch.mockRestore() }
})
