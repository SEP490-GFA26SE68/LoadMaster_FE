import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/App'
import { Providers } from '@/app/providers'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'

/** Sân kho trên kho mẫu, mở ở đúng ngày neo của seed: TRIP-2026-0914 đã duyệt, TRIP-011 đang xếp, TRIP-010 xếp xong, TRIP-009 đang chạy. */
const WAIT = { timeout: 10_000 }

beforeEach(() => {
  sessionStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-09-14T09:00:00+07:00'))
})

function open(path: string, role: Role = 'dispatcher') {
  signedInAs(role)
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<Providers><RouterProvider router={router} /></Providers>)
  return { router, user: userEvent.setup() }
}

const door = (name: string) => screen.findByRole('link', { name }, WAIT)
const rowOf = async (name: string) => within((await door(name)).closest('li')!)
const YARD_NAME = 'Tuyến Q.7 – Thủ Dầu Một – Dĩ An – Biên Hoà'
const LOADING_NAME = 'Tuyến Tân Bình – Q.1 – Q.7'
const ROAD_NAME = 'Tuyến Thủ Dầu Một – Sóng Thần'

describe('Sân kho của hôm nay', () => {
  it('chia các chuyến theo chỗ xe đang đứng, kèm tiến độ và việc tiếp theo', async () => {
    open('/san-kho')
    const dock = within(await screen.findByRole('region', { name: /Ở cửa kho/ }, WAIT))
    expect(dock.getAllByRole('listitem')).toHaveLength(3)
    const road = within(screen.getByRole('region', { name: /Đang trên đường/ }))
    expect(road.getAllByRole('listitem')).toHaveLength(1)

    const loading = await rowOf(LOADING_NAME)
    expect(loading.getByText('Đang xếp hàng')).toBeVisible()
    expect(loading.getByRole('progressbar', { name: 'Đã xếp 110 / 280 kiện' })).toBeVisible()
    expect(loading.getByText('Đặng Hoài Nam')).toBeVisible()

    const onRoad = await rowOf(ROAD_NAME)
    expect(await onRoad.findByText('Đã giao 1 / 3 điểm')).toBeVisible()
    expect(onRoad.getByRole('link', { name: 'Theo dõi ở Giám sát TRIP-009' })).toHaveAttribute('href', '/giam-sat?chuyen=TRIP-009')
    expect((await rowOf(YARD_NAME)).getByRole('link', { name: 'Mở phương án 3D TRIP-2026-0914' })).toHaveAttribute('href', '/chuyen/TRIP-2026-0914/phuong-an')
  })

  it('màn sân không có nút chính; dòng số dưới tiêu đề đếm đúng các cửa', async () => {
    open('/san-kho')
    await door(YARD_NAME)
    expect(screen.getAllByText('4 chuyến · 2 đang xếp · 1 đang chạy')[0]).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('mũi tên chuyển giữa các cửa', async () => {
    const { user } = open('/san-kho')
    const first = await door('Tuyến Thủ Đức – An Phú – Phú Nhuận')
    act(() => first.focus())
    await user.keyboard('{ArrowDown}')
    expect(await door(LOADING_NAME)).toHaveFocus()
    await user.keyboard('{End}')
    expect(await door(ROAD_NAME)).toHaveFocus()
    await user.keyboard('{Home}')
    expect(first).toHaveFocus()
  })
})

describe('mở một cửa', () => {
  it('ghi mã chuyến lên URL, tiêu đề nhận focus, có đúng một việc tiếp theo; Esc quay ra và trả focus về cửa vừa bấm', async () => {
    const { router, user } = open('/san-kho')
    await user.click(await door(YARD_NAME))
    const title = await screen.findByRole('heading', { level: 2, name: YARD_NAME }, WAIT)
    expect(title).toHaveFocus()
    expect(router.state.location.search).toBe('?chuyen=TRIP-2026-0914')

    const step = within(screen.getByRole('region', { name: 'Việc tiếp theo' }))
    expect(await step.findByRole('link', { name: 'Mở phương án 3D' })).toHaveAttribute('href', '/chuyen/TRIP-2026-0914/phuong-an')
    expect(step.getByRole('link', { name: 'Mở chi tiết chuyến' })).toHaveAttribute('href', '/chuyen/TRIP-2026-0914')

    const plans = within(await screen.findByRole('region', { name: 'Phương án xếp hàng' }, WAIT))
    expect(plans.getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(plans.getAllByText('MOCK RESULT').length).toBeGreaterThan(0)
    expect(plans.getByText('Đã duyệt')).toBeVisible()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(router.state.location.search).toBe(''))
    await waitFor(async () => expect(await door(YARD_NAME)).toHaveFocus())
  })

  it('nút "Về sân kho" và nút Back của trình duyệt đều quay ra sân', async () => {
    const { router, user } = open('/san-kho')
    await user.click(await door(LOADING_NAME))
    await user.click(await screen.findByRole('button', { name: 'Về sân kho' }, WAIT))
    await waitFor(async () => expect(await door(LOADING_NAME)).toHaveFocus())

    await user.click(await door(ROAD_NAME))
    expect(await screen.findByRole('heading', { level: 2, name: ROAD_NAME }, WAIT)).toBeVisible()
    await act(() => router.navigate(-1))
    expect(await door(ROAD_NAME)).toBeVisible()
  })

  it('liên kết mở thẳng một chuyến của ngày khác thì sân sang đúng ngày đó; quay ra ở lại ngày đó', async () => {
    const { router, user } = open('/san-kho?chuyen=trip-012')
    expect(await screen.findByRole('heading', { level: 2, name: 'Tuyến Bình Chánh – Biên Hoà' }, WAIT)).toBeVisible()
    expect(router.state.location.search).toBe('?chuyen=trip-012&ngay=2026-09-15')
    await user.click(screen.getByRole('button', { name: 'Về sân kho' }))
    await waitFor(() => expect(router.state.location.search).toBe('?ngay=2026-09-15'))
  })

  it('quản lý công ty không có quyền tối ưu: chuyến thiếu phương án dẫn về Chi tiết chuyến', async () => {
    open('/san-kho?ngay=2026-09-16&chuyen=TRIP-014', 'companyManager')
    const step = within(await screen.findByRole('region', { name: 'Việc tiếp theo' }, WAIT))
    expect(step.getByRole('link', { name: 'Mở chi tiết chuyến' })).toHaveAttribute('href', '/chuyen/TRIP-014')
    expect(step.getAllByRole('link')).toHaveLength(1)
  })
})

describe('không có cửa nào để hiện', () => {
  it('chuyến đã huỷ và mã lạ nói đúng lý do, có lối về sân', async () => {
    const { router, user } = open('/san-kho?chuyen=TRIP-004')
    expect(await screen.findByRole('heading', { name: 'Chuyến TRIP-004 đã huỷ' }, WAIT)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Về sân kho' }))
    expect(await door(YARD_NAME)).toBeVisible()
    await act(() => router.navigate('/san-kho?chuyen=TRIP-999'))
    expect(await screen.findByRole('heading', { name: 'Không tìm thấy chuyến TRIP-999' }, WAIT)).toBeVisible()
  })

  it('ngày trống có nút sang ngày gần nhất có chuyến', async () => {
    const { router, user } = open('/san-kho?ngay=2026-10-20')
    expect(await screen.findByRole('heading', { name: 'Ngày 20/10/2026 không có chuyến nào' }, WAIT)).toBeVisible()
    await user.click(await screen.findByRole('button', { name: 'Xem ngày 16/09/2026' }, WAIT))
    expect(router.state.location.search).toBe('?ngay=2026-09-16')
    expect(await door('Tuyến Tân An – Dĩ An')).toBeVisible()
  })

  it('đổi ngày bằng nút hôm trước, hôm sau và Hôm nay', async () => {
    const { router, user } = open('/san-kho')
    await door(YARD_NAME)
    await user.click(screen.getByRole('button', { name: 'Hôm sau' }))
    expect(router.state.location.search).toBe('?ngay=2026-09-15')
    expect(await door('Tuyến Bình Chánh – Biên Hoà')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Hôm nay' }))
    expect(router.state.location.search).toBe('')
  })
})
