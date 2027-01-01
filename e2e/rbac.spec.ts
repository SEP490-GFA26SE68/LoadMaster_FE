import { expect, test } from './fixtures'
import { navigateInApp, SEED_TRIP, signInWith, signOutInApp } from './spec-flow-helpers'
import { navLabels, openNavItem } from './nav-helpers'

/**
 * Phân quyền giả lập ở FE (LM-084, D-41): mỗi vai trò mở đúng màn chính, nav chỉ có mục được phép, route không có quyền là 403
 * có lối về, quản lý xem chuyến và phương án chỉ đọc. FE-0-01, FE-0-03: tám vai trò của PRD v2, tài khoản của hai công ty, quản trị hệ
 * thống không còn quyền vận hành. FE-0-07: điều phối viên duyệt phương án, hàng đợi `/duyet` đã bỏ. FE-0-06: không còn nhà sản xuất,
 * logistics, lô hàng và nhận hàng. Kho kiện, loại kiện ghi theo nhân viên kho; yêu cầu giao do điều phối viên lập (như backend).
 */

/** Mỗi tài khoản demo → màn chính của vai trò và tiêu đề của màn đó (không phải màn 403 hay 404). */
const HOMES: readonly (readonly [email: string, path: string, heading: string])[] = [
  // Nền tảng: quản trị hệ thống mở công ty (FE-8-06), quản lý nền tảng mở danh mục gói (FE-8-02), hỗ trợ khách hàng mở yêu cầu hỗ trợ (FE-8-07)
  ['quantri@loadmaster.vn', '/nen-tang/cong-ty', 'Công ty'],
  ['nentang@loadmaster.vn', '/nen-tang/goi', 'Gói cước'],
  ['hotro@loadmaster.vn', '/ho-tro', 'Hỗ trợ khách hàng'],
  // Long Bình
  ['qtcongty@loadmaster.vn', '/nguoi-dung', 'Nhân viên'],
  ['quanly@loadmaster.vn', '/tong-quan', 'Bảng điều khiển'],
  ['dieuphoi@loadmaster.vn', '/chuyen', 'Chuyến hàng'],
  ['kho@loadmaster.vn', '/tra-cuu-kien', 'Tra cứu kiện'],
  ['taixe@loadmaster.vn', '/tai-xe', 'Chuyến của tôi'],
  // Phương Nam: đủ năm vai trò công ty — `viet.lam@` là nhân viên kho (FE-0-06)
  ['qtcongty@phuongnam.vn', '/nguoi-dung', 'Nhân viên'],
  ['quanly@phuongnam.vn', '/tong-quan', 'Bảng điều khiển'],
  ['dieuphoi@phuongnam.vn', '/chuyen', 'Chuyến hàng'],
  ['viet.lam@phuongnam.vn', '/tra-cuu-kien', 'Tra cứu kiện'],
  ['taixe@phuongnam.vn', '/tai-xe', 'Chuyến của tôi'],
]

test('every demo account signs in and lands on the home screen of its role (FE-0-03)', async ({ page, browserErrors }) => {
  await page.goto('/dang-nhap')
  for (const [email, path, heading] of HOMES) {
    await signInWith(page, email)
    await expect.poll(() => new URL(page.url()).pathname, { message: email }).toBe(path)
    await expect(page.getByRole('heading', { level: 1, name: heading, exact: true }), email).toBeVisible()
    await signOutInApp(page)
  }
  expect(browserErrors).toStrictEqual([])
})

test('the quick sign-in box groups accounts by platform and company; picking one fills the form (FE-0-03)', async ({ page, browserErrors }) => {
  await page.goto('/dang-nhap')
  const roles = (group: string) => page.getByRole('group', { name: group, exact: true }).getByRole('button')
  // Danh sách thu gọn sau một nút; mở ra mới có các nhóm
  await expect(page.getByRole('main').getByRole('group')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tài khoản dùng thử', exact: true }).click()
  await expect(roles('Nền tảng')).toHaveText([
    /^Quản trị hệ thống\s*quantri@loadmaster\.vn$/, /^Quản lý nền tảng\s*nentang@loadmaster\.vn$/, /^Hỗ trợ khách hàng\s*hotro@loadmaster\.vn$/,
  ])
  await expect(roles('Công ty TNHH Vận tải Long Bình')).toHaveText([
    /^Quản trị công ty\s*qtcongty@loadmaster\.vn$/, /^Quản lý công ty\s*quanly@loadmaster\.vn$/, /^Điều phối viên\s*dieuphoi@loadmaster\.vn$/,
    /^Nhân viên kho\s*kho@loadmaster\.vn$/, /^Tài xế\s*taixe@loadmaster\.vn$/,
  ])
  await expect(roles('Công ty CP Giao nhận Phương Nam')).toHaveText([
    /^Quản trị công ty\s*qtcongty@phuongnam\.vn$/, /^Quản lý công ty\s*quanly@phuongnam\.vn$/, /^Điều phối viên\s*dieuphoi@phuongnam\.vn$/,
    /^Nhân viên kho\s*viet\.lam@phuongnam\.vn$/, /^Tài xế\s*taixe@phuongnam\.vn$/,
  ])
  // Ba nhóm: nền tảng và hai công ty logistics — không còn nhóm của nhà sản xuất, không dòng nào mang nhãn vai trò đã bỏ (FE-0-06)
  // Nút ngôn ngữ ở đầu trang cũng là một nhóm (V2.3 đợt 7), nên chỉ đếm nhóm trong phần chính của màn
  await expect(page.getByRole('main').getByRole('group')).toHaveCount(3)
  await expect(page.getByText(/Nhà sản xuất|logistics/i)).toHaveCount(0)

  await roles('Công ty CP Giao nhận Phương Nam').filter({ hasText: 'Điều phối viên' }).click()
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('dieuphoi@phuongnam.vn')
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/chuyen')
  await expect(page.getByRole('button', { name: 'Tài khoản Kiều Anh Tuấn', exact: true })).toBeVisible()
  expect(browserErrors).toStrictEqual([])
})

test('customer support lands on the support screen with its nav items and is never stranded: logo, 403 and 404 lead back (FE-8-07)', async ({ page, browserErrors }) => {
  await page.goto('/dang-nhap')
  await signInWith(page, 'hotro@loadmaster.vn')
  await page.waitForURL((url) => url.pathname === '/ho-tro')
  await expect(page.getByRole('link', { name: 'LoadMaster — về màn chính', exact: true })).toHaveAttribute('href', '/ho-tro')
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link')).toHaveText(['Hỗ trợ', 'Liên hệ của khách'])
  // Menu tài khoản: vai trò, không có dòng kho (người dùng nền tảng không thuộc kho nào) và không có mục yêu cầu hỗ trợ (đó là của người dùng công ty)
  await page.getByRole('button', { name: /^Tài khoản / }).click()
  await expect(page.getByRole('menu')).toContainText('Hỗ trợ khách hàng')
  await expect(page.getByRole('menuitem')).toHaveText(['Hồ sơ cá nhân', 'Đăng xuất'])
  await page.keyboard.press('Escape')

  await navigateInApp(page, '/chuyen')
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Về màn chính', exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/ho-tro')

  await navigateInApp(page, '/duyet')
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Về màn chính', exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/ho-tro')
  await expect(page.getByRole('heading', { level: 1, name: 'Hỗ trợ khách hàng', exact: true })).toBeVisible()
  expect(browserErrors).toStrictEqual([])
})

test('the system administrator has companies, users, the audit log and guest contacts only: trips, fleet and the dashboard are forbidden (FE-0-01)', async ({ page, login, browserErrors }) => {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })
  await login('/', 'systemAdmin')
  await page.waitForURL((url) => url.pathname === '/nen-tang/cong-ty')
  await expect(nav.getByRole('link')).toHaveText(['Công ty', 'Người dùng', 'Nhật ký', 'Liên hệ của khách'])
  for (const route of ['/tong-quan', '/chuyen', `/chuyen/${SEED_TRIP}/phuong-an`, '/doi-xe', '/kho', '/tai-xe']) {
    await navigateInApp(page, route)
    await expect(page.getByRole('heading', { name: 'Không có quyền truy cập', exact: true }), route).toBeVisible()
    // Về màn chính trước khi thử route kế tiếp: màn 403 của route trước không được làm route sau đạt thay
    await page.getByRole('link', { name: 'Về màn chính', exact: true }).click()
    await page.waitForURL((url) => url.pathname === '/nen-tang/cong-ty')
    await expect(page.getByRole('heading', { level: 1, name: 'Công ty', exact: true }), route).toBeVisible()
  }
  expect(browserErrors).toStrictEqual([])
})

test('the company manager lands on the dashboard and sees its own nav items: requirements and the pool read-only (FE-0-04, FE-4b-02)', async ({ page, login, browserErrors }) => {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })
  await login('/', 'companyManager')
  await page.waitForURL((url) => url.pathname === '/tong-quan')
  await expect.poll(() => navLabels(nav, page)).toStrictEqual(['Bảng điều khiển', 'Yêu cầu giao', 'Kho kiện', 'Chuyến hàng', 'Sân kho', 'Giám sát', 'Đội xe'])
  // Yêu cầu giao: điều phối viên lập (như backend), quản lý công ty chỉ xem
  await openNavItem(nav, page, 'Yêu cầu giao')
  await page.waitForURL((url) => url.pathname === '/yeu-cau-giao')
  await expect(page.getByRole('heading', { level: 1, name: 'Yêu cầu giao', exact: true })).toBeVisible()
  await expect(page.getByRole('row', { name: /REQ-/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạo yêu cầu giao', exact: true })).toHaveCount(0)
  // Kho kiện với quản lý công ty là màn chỉ đọc (FE-3b-03): không thêm kiện, không nhập file, không chọn kiện in nhãn, không gỡ cờ
  await openNavItem(nav, page, 'Kho kiện')
  await page.waitForURL((url) => url.pathname === '/kien-hang')
  await expect(page.getByText('2.951 kiện trong kho kiện', { exact: true })).toBeVisible()
  for (const name of ['Thêm kiện', 'Nhập file']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Loại kiện', exact: true })).toHaveCount(0)
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Cờ', exact: true }).click()
  await page.getByRole('option', { name: 'Hư hỏng', exact: true }).click()
  await page.getByRole('button', { name: 'AM-BHA-2609-05', exact: true }).click()
  const packagePanel = page.getByRole('complementary', { name: 'Chi tiết kiện AM-BHA-2609-05' })
  await expect(packagePanel.getByRole('img', { name: /^Mã QR LM-/ })).toBeVisible()
  await expect(packagePanel.getByRole('button', { name: /Gỡ cờ/ })).toHaveCount(0)
  await expect(packagePanel.getByRole('link', { name: 'In nhãn QR', exact: true })).toHaveCount(0)
  // Danh sách chuyến: quản lý không duyệt phương án nên không có "cần bạn xử lý"
  await openNavItem(nav, page, 'Chuyến hàng')
  await page.waitForURL((url) => url.pathname === '/chuyen')
  const hero = page.getByRole('heading', { level: 1, name: 'Chuyến hàng', exact: true }).locator('xpath=ancestor::header[1]')
  await expect(hero).toContainText('đang vận chuyển')
  await expect(hero).not.toContainText('cần bạn xử lý')
  expect(browserErrors).toStrictEqual([])
})

test('the dispatcher writes delivery requirements and reads the pool; the shipment and receiving routes are gone for everyone (FE-0-06)', async ({ page, login, browserErrors }) => {
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })
  await login('/', 'dispatcher')
  await page.waitForURL((url) => url.pathname === '/chuyen')
  await expect(nav.getByRole('link')).toHaveText(['Chuyến hàng', 'Sân kho', 'Giám sát', 'Kho kiện', 'Yêu cầu giao', 'Đội xe', 'Bảng điều khiển'])
  // Yêu cầu giao là việc của điều phối viên (requirements.edit, như backend): có nút tạo
  await nav.getByRole('link', { name: 'Yêu cầu giao', exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/yeu-cau-giao')
  await expect(page.getByRole('row', { name: /REQ-/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạo yêu cầu giao', exact: true })).toBeVisible()
  await nav.getByRole('link', { name: 'Kho kiện', exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/kien-hang')
  await expect(page.getByRole('heading', { level: 1, name: 'Kho kiện', exact: true })).toBeVisible()
  // Điều phối viên thấy cả 2.951 kiện của kho kiện Long Bình: 88 kiện có từ trước và 2.863 kiện của các chuyến seed (FE-3b-07);
  // ghi vào kho kiện là việc của nhân viên kho (packages.manage)
  await expect(page.getByText('2.951 kiện trong kho kiện', { exact: true })).toBeVisible()
  for (const name of ['Thêm kiện', 'Nhập file']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)

  // Lô hàng và nhận hàng: đường dẫn cũ là màn 404 (không phải 403), có lối về màn chính
  for (const route of ['/lo-hang', '/lo-hang/SHP-002', '/nhan-hang']) {
    await navigateInApp(page, route)
    await expect(page.getByRole('heading', { level: 1, name: 'Không tìm thấy trang', exact: true }), route).toBeVisible()
    await page.getByRole('link', { name: 'Về màn chính', exact: true }).click()
    await page.waitForURL((url) => url.pathname === '/chuyen')
    await expect(page.getByRole('heading', { level: 1, name: 'Chuyến hàng', exact: true }), route).toBeVisible()
  }
  expect(browserErrors).toStrictEqual([])
})

test('a warehouse worker of the second company opening delivery requirements gets 403 with a way back to the warehouse (FE-0-06)', async ({ page, browserErrors }) => {
  await page.goto('/yeu-cau-giao')
  await signInWith(page, 'viet.lam@phuongnam.vn')
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Về màn chính', exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/tra-cuu-kien')
  await expect(page.getByRole('heading', { level: 1, name: 'Tra cứu kiện', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tài khoản Lâm Quốc Việt', exact: true })).toBeVisible()
  expect(browserErrors).toStrictEqual([])
})

test('a driver opening the admin screen gets 403 with a way back', { tag: '@phone' }, async ({ page, login, browserErrors }) => {
  await login('/nguoi-dung', 'driver')
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Về màn chính', exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/tai-xe')
  await expect(page.getByRole('heading', { level: 1, name: 'Chuyến của tôi', exact: true })).toBeVisible()
  expect(browserErrors).toStrictEqual([])
})

test('the company manager reads trips and plans without any write action; the approval queue is gone (FE-0-07)', async ({ page, login, browserErrors }) => {
  await login(`/chuyen/${SEED_TRIP}`, 'companyManager')
  await expect(page.getByRole('heading', { name: 'Kiện hàng', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Chạy tối ưu', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Thêm kiện', exact: true })).toHaveCount(0)
  // Chuyến Đã lập kế hoạch: "Đổi xe" là nút mở hộp thoại (FE-5b-08); chuyến nháp là liên kết tới form sửa
  await expect(page.getByRole('button', { name: 'Đổi xe', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Đổi xe', exact: true })).toHaveCount(0)

  // Planner chỉ xem, cả bản đã duyệt lẫn bản chưa duyệt REV-001: không Chỉnh sửa, không Duyệt, một dòng lý do
  for (const route of [`/chuyen/${SEED_TRIP}/phuong-an`, `/chuyen/${SEED_TRIP}/phuong-an?revision=REV-001`]) {
    await navigateInApp(page, route)
    await page.locator('canvas:not(.maplibregl-canvas)').waitFor()
    await expect(page.getByText('MOCK RESULT', { exact: true }), route).toBeVisible()
    await expect(page.locator('[data-planner-lock="readOnly"]'), route).toHaveText('Chỉ xem: chỉ điều phối viên chỉnh sửa và duyệt phương án.')
    for (const name of ['Chỉnh sửa', 'Duyệt phương án', 'Duyệt bản chỉnh']) {
      await expect(page.getByRole('button', { name, exact: true }), `${route}: ${name}`).toHaveCount(0)
    }
  }
  // Thẻ xe vẫn có cho người chỉ đọc: bảng thông số xe mở được, chân bảng không có "Đổi xe"
  await page.getByRole('button', { name: /^Xe của chuyến: / }).click()
  const vehiclePanel = page.getByRole('dialog', { name: 'Xe của chuyến', exact: true })
  await expect(vehiclePanel).toContainText('Tải trọng tối đa')
  await expect(vehiclePanel.getByRole('button', { name: 'Đổi xe', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(vehiclePanel).toHaveCount(0)

  await navigateInApp(page, `/chuyen/${SEED_TRIP}/toi-uu`)
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập', exact: true })).toBeVisible()
  // Hàng đợi duyệt của quản lý đã bỏ: đường dẫn cũ là màn 404 (không phải 403), có lối về màn chính
  await navigateInApp(page, '/duyet')
  await expect(page.getByRole('heading', { level: 1, name: 'Không tìm thấy trang', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Về màn chính', exact: true }).click()
  await page.waitForURL((url) => url.pathname === '/tong-quan')
  expect(browserErrors).toStrictEqual([])
})

test('the dispatcher edits and approves an unapproved plan: no lock, no line about waiting for someone else (FE-0-07)', async ({ page, login, browserErrors }) => {
  await login(`/chuyen/${SEED_TRIP}/phuong-an?revision=REV-001`, 'dispatcher')
  await page.locator('canvas:not(.maplibregl-canvas)').waitFor()
  await expect(page.getByRole('button', { name: 'Duyệt phương án', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Chỉnh sửa', exact: true })).toBeVisible()
  await expect(page.locator('[data-planner-lock]')).toHaveCount(0)
  await expect(page.getByText(/quản lý công ty/i)).toHaveCount(0)
  expect(browserErrors).toStrictEqual([])
})
