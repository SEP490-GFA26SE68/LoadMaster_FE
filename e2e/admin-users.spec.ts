import type { Page } from '@playwright/test'
import { DEMO_EMAILS, DEMO_PASSWORD, expect, test } from './fixtures'
import { MOCK_DB } from './spec-flow-helpers'
import { PERMISSIONS } from '../src/features/auth/permissions'
import { PERMISSION_GROUPS } from '../src/features/admin/permission-groups'

/**
 * Quản trị người dùng (LM-092, D-42): tài khoản quản trị công ty tạo đăng nhập được bằng mật khẩu tạm (gửi qua email) và mở đúng màn
 * của vai trò; khoá rồi thì đăng nhập báo khoá. Kho in-memory: đổi người dùng bằng đăng xuất/đăng nhập trong app, không `page.goto`.
 * FE-0-08: một màn, hai phạm vi — quản trị công ty tạo, sửa, khoá người của công ty mình (tạo tài xế là việc của họ); quản trị hệ thống
 * thấy mọi công ty, chỉ tạo tài khoản nền tảng, và với nhân sự công ty chỉ khoá, mở khoá, đặt lại mật khẩu.
 */
const NEW_DRIVER = { name: 'Mai Văn Phúc', email: 'phuc.mai@loadmaster.vn' }
/** Quản trị công ty demo của Long Bình (`qtcongty@loadmaster.vn`). */
const COMPANY_ADMIN = 'Dương Thị Kim Oanh'

async function signOutFromMenu(page: Page, name: string) {
  await page.getByRole('button', { name: `Tài khoản ${name}`, exact: true }).click()
  await page.getByRole('menuitem', { name: 'Đăng xuất', exact: true }).click()
  await page.waitForURL(/\/dang-nhap$/)
}

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
}

test('a driver account the company administrator creates signs in with its one-time password; locked, it is refused', async ({ page, login, browserErrors }) => {
  await login('/nguoi-dung', 'companyAdmin')
  await page.getByRole('button', { name: 'Thêm nhân viên', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Thêm người dùng', exact: true })
  await form.getByRole('textbox', { name: 'Họ và tên', exact: true }).fill(NEW_DRIVER.name)
  await form.getByRole('textbox', { name: 'Số điện thoại', exact: true }).fill('0915111222')
  await form.getByRole('textbox', { name: 'Email', exact: true }).fill(NEW_DRIVER.email)
  await form.getByRole('textbox', { name: 'Kho / chi nhánh', exact: true }).fill('Kho Long Bình')
  await form.getByRole('combobox', { name: 'Vai trò', exact: true }).click()
  await page.getByRole('option', { name: 'Tài xế', exact: true }).click()
  await form.getByRole('combobox', { name: 'Vùng làm việc', exact: true }).click()
  await page.getByRole('option', { name: 'Vùng II', exact: true }).click()
  await form.getByRole('button', { name: 'Thêm người dùng', exact: true }).click()

  // Quản trị công ty không thấy mật khẩu tạm (gửi qua email, 14/11/2026): màn chỉ báo đã gửi. Kho mẫu không gửi email, nên test lấy
  // mật khẩu tạm bằng một lần đặt lại ngay trong kho của trang — đúng hàm nút "Đặt lại mật khẩu" gọi.
  await expect(page.getByText(`Đã thêm nhân viên ${NEW_DRIVER.name}.`, { exact: false })).toBeVisible()
  await expect(page.getByRole('dialog', { name: `Đã tạo tài khoản ${NEW_DRIVER.name}`, exact: true })).toHaveCount(0)
  await expect(page.getByRole('row', { name: new RegExp(NEW_DRIVER.name) })).toContainText('Đang hoạt động')
  const password = await page.evaluate(async ({ db, email }) => {
    const { getMockDb } = (await import(db)) as typeof import('@/lib/mock-db')
    const created = (await getMockDb().listUsers()).find((user) => user.email === email)
    if (!created) throw new Error('Không thấy tài khoản vừa tạo')
    return (await getMockDb().resetPassword(created.id)).temporaryPassword
  }, { db: MOCK_DB, email: NEW_DRIVER.email })
  expect(password).toMatch(/^[A-Za-z2-9]{10}$/)

  await signOutFromMenu(page, COMPANY_ADMIN)
  await signIn(page, NEW_DRIVER.email, password)
  // Tài xế đăng nhập mở "Chuyến của tôi" (LM-087) — màn chính của vai trò: nút thoát là đăng xuất
  await page.waitForURL(/\/tai-xe$/)
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).first().click()
  await page.waitForURL(/\/dang-nhap$/)

  await signIn(page, DEMO_EMAILS.companyAdmin, DEMO_PASSWORD)
  await page.waitForURL(/\/nguoi-dung$/)
  await page.getByRole('searchbox', { name: 'Tìm theo tên, email, số điện thoại, mã', exact: true }).fill('phuc.mai')
  // Lọc có debounce: chờ bảng còn đúng dòng cần rồi mới bấm, nếu không cú bấm rơi vào chỗ dòng vừa rời đi (máy chậm)
  await expect(page.getByRole('row')).toHaveCount(2)
  // Trên runner CI (chậm hơn máy dev nhiều) đôi khi cú bấm đầu không mở được menu Radix; không dựng lại được tại chỗ kể cả khi
  // bóp CPU 20×, và người dùng thật chỉ việc bấm lại — nên bấm lại cho tới khi menu mở, đừng đứng chờ một menu không bao giờ tới.
  const lock = page.getByRole('menuitem', { name: 'Khoá tài khoản', exact: true })
  await expect(async () => {
    await page.getByRole('button', { name: `Thao tác cho ${NEW_DRIVER.name}`, exact: true }).click()
    await expect(lock).toBeVisible({ timeout: 3_000 })
  }).toPass({ timeout: 30_000 })
  await lock.click()
  // Khoá hỏi lại trước khi ghi
  await page.getByRole('dialog', { name: `Khoá tài khoản ${NEW_DRIVER.name}?`, exact: true })
    .getByRole('button', { name: 'Khoá tài khoản', exact: true }).click()
  await expect(page.getByText(`Đã khoá tài khoản ${NEW_DRIVER.name}`, { exact: true })).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(NEW_DRIVER.name) })).toContainText('Đã khoá')

  await signOutFromMenu(page, COMPANY_ADMIN)
  await signIn(page, NEW_DRIVER.email, password)
  await expect(page.getByRole('alert')).toHaveText('Tài khoản đã bị khoá. Liên hệ quản trị viên của bạn để mở khoá.')
  await expect(page).toHaveURL(/\/dang-nhap$/)
  expect(browserErrors).toStrictEqual([])
})

test('company admin edits managers company-wide and must choose a region to switch to driver', async ({ page, login, browserErrors }) => {
  await login('/nguoi-dung', 'companyAdmin')
  const menu = page.getByRole('button', { name: 'Thao tác cho Trần Thị Mai', exact: true })
  const edit = page.getByRole('menuitem', { name: 'Sửa thông tin', exact: true })
  const form = page.getByRole('dialog', { name: 'Sửa người dùng', exact: true })
  const region = form.getByRole('combobox', { name: 'Vùng làm việc', exact: true })
  await menu.click()
  await edit.click()
  await expect(region).toHaveCount(0)
  await form.getByRole('combobox', { name: 'Vai trò' }).click()
  await page.getByRole('option', { name: 'Tài xế', exact: true }).click()
  await form.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click()
  await expect(form.getByText('Vui lòng chọn vùng làm việc')).toBeVisible()
  await region.click()
  await page.getByRole('option', { name: 'Vùng II', exact: true }).click()
  await form.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click()
  await expect(form).toBeHidden()
  await menu.click()
  await edit.click()
  await expect(region).toHaveText('Vùng II')
  expect(browserErrors).toStrictEqual([])
})

test('the system administrator sees every company, filters by company, locks company staff but cannot edit them or create a driver', async ({ page, login, browserErrors }) => {
  await login('/nguoi-dung', 'systemAdmin')
  const table = page.getByRole('table')
  await expect(table.getByRole('columnheader', { name: 'Công ty', exact: true })).toBeVisible()
  // 20 tài khoản seed của nền tảng và hai công ty, cộng dòng tiêu đề
  await expect(page.getByRole('row')).toHaveCount(21)

  await page.getByRole('combobox', { name: 'Công ty', exact: true }).click()
  await page.getByRole('option', { name: 'Công ty CP Giao nhận Phương Nam', exact: true }).click()
  await expect(page).toHaveURL(/\/nguoi-dung\?cong-ty=LOG-002$/)
  await expect(page.getByRole('row')).toHaveCount(6)
  const driver = page.getByRole('row', { name: /Thái Văn Sơn/ })
  await expect(driver).toContainText('Công ty CP Giao nhận Phương Nam')

  // Nhân sự công ty: Sửa và Xoá mờ kèm lý do ngay trong menu; Khoá thì quản trị hệ thống làm được
  const menu = page.getByRole('menu')
  await expect(async () => {
    await page.getByRole('button', { name: 'Thao tác cho Thái Văn Sơn', exact: true }).click()
    await expect(menu).toBeVisible({ timeout: 3_000 })
  }).toPass({ timeout: 30_000 })
  for (const name of [/^Sửa thông tin/, /^Xoá tài khoản/]) {
    await expect(menu.getByRole('menuitem', { name })).toBeDisabled()
    await expect(menu.getByRole('menuitem', { name })).toContainText('Nhân sự công ty do quản trị công ty đó quản lý')
  }
  await menu.getByRole('menuitem', { name: 'Khoá tài khoản', exact: true }).click()
  await expect(page.getByText('Đã khoá tài khoản Thái Văn Sơn', { exact: true })).toBeVisible()
  await expect(driver).toContainText('Đã khoá')

  // Thêm người dùng: chỉ ba vai trò nền tảng, không có ô kho — tài xế do quản trị công ty tạo
  await page.getByRole('button', { name: 'Thêm người dùng', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Thêm người dùng', exact: true })
  await expect(form.getByRole('textbox', { name: 'Kho / chi nhánh', exact: true })).toHaveCount(0)
  await form.getByRole('combobox', { name: 'Vai trò', exact: true }).click()
  await expect(page.getByRole('option')).toHaveText(['Quản trị hệ thống', 'Quản lý nền tảng', 'Hỗ trợ khách hàng'])
  expect(browserErrors).toStrictEqual([])
})

test('row click opens the user detail panel beside the table at 1366 px; the phone column steps aside and Esc closes it', async ({ page, login, browserErrors }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await login('/nguoi-dung', 'systemAdmin')
  const table = page.getByRole('table')
  const phoneHeader = table.getByRole('columnheader', { name: 'Điện thoại', exact: true })
  await expect(phoneHeader).toBeVisible()

  await page.getByRole('row', { name: /Nguyễn Thanh Tùng/ }).getByText('Kho Long Bình').click()
  const panel = page.getByRole('complementary', { name: 'Chi tiết tài khoản Nguyễn Thanh Tùng', exact: true })
  await expect(panel.getByRole('heading', { level: 2, name: 'Nguyễn Thanh Tùng', exact: true })).toBeFocused()
  await expect(panel).toContainText('0901 234 567')
  // 21 quyền của điều phối viên (payroll.viewOwn + ma trận PRD v2, đã bỏ hai quyền nhận hàng dọc đường)
  await expect(panel.getByRole('listitem')).toHaveCount(21)
  await expect(phoneHeader).toHaveCount(0)

  // Panel nằm cạnh bảng, không xuống dưới; không có gì cuộn ngang
  const [tableBox, panelBox] = await Promise.all([table.boundingBox(), panel.boundingBox()])
  expect(panelBox!.x).toBeGreaterThan(tableBox!.x + tableBox!.width)
  expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(1366)
  const overflowing = await page.evaluate(() => [...document.querySelectorAll('html, [role="tabpanel"], table')]
    .filter((element) => element.scrollWidth > element.clientWidth + 1).length)
  expect(overflowing).toBe(0)

  // Lăn chuột trên bảng: tab cuộn, panel dính lại trong khung nhìn
  await page.mouse.move(tableBox!.x + 200, 600)
  await page.mouse.wheel(0, 2000)
  await expect.poll(() => page.getByRole('tabpanel').evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  await expect(panel).toBeInViewport()

  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(phoneHeader).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nguyễn Thanh Tùng', exact: true })).toBeFocused()
  expect(browserErrors).toStrictEqual([])
})

/**
 * FE-0-01 (quyết định G13), FE-0-06: ma trận quyền 8 vai trò × 39 quyền vừa 1.366 px — trang, tab và bảng không cuộn ngang, tên vai trò
 * xuống tối đa hai dòng và không tràn sang cột bên, nhãn quyền không bị cắt ở dòng cuối. Kiểm cả bản tiếng Anh (tên vai trò dài hơn).
 */
for (const lang of ['vi', 'en'] as const) {
  test(`the permission matrix fits 1366 px without sideways scrolling or cut labels (${lang})`, async ({ page, login, browserErrors }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await login('/nguoi-dung', 'systemAdmin')
    if (lang === 'en') await page.goto('/nguoi-dung?lang=en')
    await page.getByRole('tab', { name: lang === 'vi' ? 'Ma trận quyền' : 'Permission matrix', exact: true }).click()
    const matrix = page.getByRole('table')
    await expect(matrix.getByRole('columnheader')).toHaveCount(9)
    // Header + current permission groups + every permission + total (payroll.manage, payroll.viewOwn, companyWarehouses.manage).
    await expect(matrix.getByRole('row')).toHaveCount(2 + PERMISSION_GROUPS.length + PERMISSIONS.length)
    await expect(matrix.getByText(lang === 'vi' ? 'Quản lý kho của công ty' : 'Manage company warehouses', { exact: true })).toBeVisible()

    const layout = await page.evaluate(() => {
      const table = document.querySelector('table')!
      const scrolling = [...document.querySelectorAll('html, [role="tabpanel"], section, table')]
        .filter((element) => element.scrollWidth > element.clientWidth + 1).map((element) => element.tagName)
      const headers = [...table.querySelectorAll('thead th')].slice(1).map((th) => {
        const text = th.querySelector('span > span')!
        const [cell, label] = [th.getBoundingClientRect(), text.getBoundingClientRect()]
        const lines = Math.round(label.height / Number.parseFloat(getComputedStyle(text).lineHeight))
        return { name: text.textContent, lines, inside: label.left >= cell.left - 0.5 && label.right <= cell.right + 0.5 && text.scrollWidth <= text.clientWidth + 1 }
      })
      const cut = [...table.querySelectorAll<HTMLElement>('td span:not(.sr-only)')]
        .filter((span) => span.scrollWidth > span.clientWidth + 1 || span.scrollHeight > span.clientHeight + 1)
        .map((span) => span.textContent)
      return { scrolling, headers, cut, right: table.getBoundingClientRect().right }
    })
    expect(layout.scrolling).toStrictEqual([])
    expect(layout.right).toBeLessThanOrEqual(1366)
    expect(layout.headers).toHaveLength(8)
    expect(layout.headers.filter((header) => !header.inside || header.lines > 2)).toStrictEqual([])
    expect(layout.cut).toStrictEqual([])
    expect(browserErrors).toStrictEqual([])
  })
}
