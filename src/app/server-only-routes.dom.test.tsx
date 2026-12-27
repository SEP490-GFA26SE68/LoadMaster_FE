import { render, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, test } from 'vitest'
import { ROLE_HOME } from '@/features/auth/landing'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { routes } from './App'
import { NAV_ITEMS, NAV_SCREENS, type NavScreen } from './nav-items'
import { Providers } from './providers'

/** Màn chỉ có khi nhóm của nó nối máy chủ: ở kho mẫu, mở thẳng đường dẫn là về màn chính của vai trò, không dừng ở câu báo hay lỗi. */
test.each<[Role, string]>([
  ['companyManager', '/bang-luong'],
  ['companyManager', '/quan-ly-kho'],
  ['dispatcher', '/phieu-luong'],
  ['warehouse', '/phieu-luong'],
  ['warehouse', '/kho-khach-hang'],
  ['companyManager', '/khach-hang'],
  ['systemManager', '/nen-tang/yeu-cau-dung-thu'],
])('%s opening %s with sample data lands on their home screen', async (role, path) => {
  signedInAs(role)
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<Providers><RouterProvider router={router} /></Providers>)
  await waitFor(() => expect(router.state.location.pathname).toBe(ROLE_HOME[role]), { timeout: 8000 })
})

test('two screens on the same rail never share an icon', () => {
  for (const [role, ids] of Object.entries(NAV_ITEMS)) {
    const icons = ids.map((id): NavScreen => NAV_SCREENS[id]).map((screen) => screen.icon)
    expect(new Set(icons).size, role).toBe(icons.length)
  }
})
