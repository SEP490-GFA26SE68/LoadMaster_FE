import { expect, test } from './fixtures'

/**
 * Danh mục gói cước của quản lý nền tảng (FE-8-02, D-90): đăng nhập mở thẳng `/nen-tang/goi`; một câu trên bảng nêu tên ba
 * gói seed chưa chốt giá; sửa giá một gói thì giá đổi và câu đó thôi nêu tên gói ấy.
 */
test.use({ collectConsoleErrors: true })

test('the platform manager lands on the plan catalogue and editing a plan price clears its provisional tag', async ({ page, login, browserErrors }) => {
  await login('/', 'systemManager')
  await page.waitForURL((url) => url.pathname === '/nen-tang/goi')
  await expect(page.getByRole('heading', { level: 1, name: 'Gói cước', exact: true })).toBeVisible()

  const basic = page.getByRole('row').filter({ has: page.getByRole('button', { name: 'Thao tác với Basic', exact: true }) })
  await expect(page.getByText('Giá và credit của Basic, Pro và Ultimate là giá trị tạm', { exact: false })).toBeVisible()
  await expect(basic).toContainText('1.200.000 ₫ / tháng')

  await page.getByRole('button', { name: 'Thao tác với Basic', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Sửa', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('áp dụng từ kỳ gia hạn kế tiếp')
  await dialog.getByRole('spinbutton', { name: 'Giá mỗi tháng' }).fill('1250000')
  await dialog.getByRole('button', { name: 'Lưu gói', exact: true }).click()

  await expect(basic).toContainText('1.250.000 ₫ / tháng')
  await expect(page.getByText('Giá và credit của Pro và Ultimate là giá trị tạm', { exact: false })).toBeVisible()
  expect(browserErrors).toStrictEqual([])
})
