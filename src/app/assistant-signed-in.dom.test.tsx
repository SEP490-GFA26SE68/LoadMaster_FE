import { render, waitFor } from '@testing-library/react'
import { isValidElement } from 'react'
import { createMemoryRouter, matchRoutes, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { assistantSession } from '@/features/marketing/assistant/assistant-session'
import { AssistantSignedIn } from '@/features/marketing/assistant/AssistantSignedIn'
import { signedInAs } from '@/test/signed-in'
import { routes } from './App'
import { Providers } from './providers'

/**
 * Trợ lý Lumo biết ai đang đăng nhập từ **một** chỗ ở cây route (`AssistantSignedIn`), không từ các nút mở trợ lý: nút trợ lý mất đi khi người dùng
 * chuyển giữa khung ứng dụng và màn toàn màn hình (kho, tài xế, Planner), nên không nút nào không có nghĩa là đã đăng xuất. Chỗ đó phải đứng
 * trên cả hai nhóm route đã đăng nhập, và vẫn đứng khi `RequireAuth` đổi Outlet thành Navigate lúc đăng xuất.
 */
const SLOW = { timeout: 8000 }

const SCREENS = ['/tong-quan', '/chuyen/TRIP-001/phuong-an', '/kho', '/tai-xe']

function layoutOf(path: string) {
  const matches = matchRoutes(routes, path) ?? []
  const index = matches.findIndex(({ route }) => isValidElement(route.element) && route.element.type === AssistantSignedIn)
  const auth = matches.findIndex(({ route }) => isValidElement(route.element) && route.element.type === RequireAuth)
  return { route: matches[index]?.route, above: index >= 0 && index < auth }
}

beforeEach(() => {
  sessionStorage.clear()
})

afterEach(() => {
  assistantSession.reset()
})

test('one layout route, above RequireAuth, serves the app shell and the full-screen screens alike', () => {
  const layouts = SCREENS.map(layoutOf)

  expect(layouts.map(({ above }) => above)).toStrictEqual(SCREENS.map(() => true))
  expect(new Set(layouts.map(({ route }) => route)).size).toBe(1)
})

test('public pages do not have it: nobody is signed in there as far as the assistant is concerned', () => {
  for (const path of ['/gioi-thieu', '/bang-gia', '/dang-nhap']) expect(layoutOf(path).route, path).toBeUndefined()
})

test.each([
  ['companyManager', '/tong-quan'],
  ['warehouse', '/kho'],
] as const)('%s on %s: the session learns who is signed in', async (role, path) => {
  const user = signedInAs(role)
  render(<Providers><RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} /></Providers>)

  await waitFor(() => expect(assistantSession.signedIn()).toBe(user.id), SLOW)
})
