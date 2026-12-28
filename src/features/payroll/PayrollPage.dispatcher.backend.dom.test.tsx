import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'

import { I18nProvider } from '@/lib/i18n'
import { openRateDialog } from '@/test/open-rate-dialog'
import { envelope, stubBackend } from '@/test/fake-backend'

import { PayrollPage } from './PayrollPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['payroll']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'payroll',
}))

afterEach(() => vi.unstubAllGlobals())

function reply(data: unknown) {
  return { body: envelope(data) }
}

function currentMonth(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function driverStubs(period: string) {
  return {
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: '2026-11-01', baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85 },
    ]),
    [`GET /api/company/payroll/periods/${period}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
  }
}

function renderPayroll() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/bang-luong']}>
          <PayrollPage />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('manager calculates dispatcher payroll and sees the draft table before locking', async () => {
  const user = userEvent.setup()
  const period = currentMonth()
  const dispatcher = {
    dispatcherId: 31,
    dispatcherName: 'Nguyễn Thanh Tùng',
    baseSalaryVnd: 10_000_000,
    overtimeDays: 3,
    overtimeAmountVnd: 300_000,
    kpiAmountVnd: 0,
    totalSalaryVnd: 10_300_000,
  }
  const dispatchers = [dispatcher]
  let payrollPeriod: { period: string; status: string; kpiAmountVnd: number; dispatchers: typeof dispatchers } | null = null
  let rate = {
    id: 7,
    effectiveFrom: '2026-11-01',
    baseSalaryVnd: 10_000_000,
    overtimeVndPerHour: 50_000,
    overtimeHoursPerDay: 2,
    overtimeDaysPerMonth: 4,
    kpiAmountVnd: 1_500_000,
  }
  const { calls } = stubBackend({
    ...driverStubs(period),
    'GET /api/company/dispatcher-payroll/settings': () => reply([rate]),
    [`GET /api/company/dispatcher-payroll/periods/${period}`]: () => payrollPeriod
      ? reply(payrollPeriod)
      : { status: 404, body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' } },
    [`POST /api/company/dispatcher-payroll/periods/${period}/calculate`]: () => {
      payrollPeriod = { period, status: 'DRAFT', kpiAmountVnd: 1_500_000, dispatchers: [...dispatchers] }
      return reply(payrollPeriod)
    },
    [`POST /api/company/dispatcher-payroll/periods/${period}/lock`]: () => {
      payrollPeriod = { ...(payrollPeriod as NonNullable<typeof payrollPeriod>), status: 'LOCKED' }
      return reply(payrollPeriod)
    },
    [`PUT /api/company/dispatcher-payroll/periods/${period}/dispatchers/31`]: () => {
      const next = [{
        ...dispatcher,
        kpiAmountVnd: 1_500_000,
        totalSalaryVnd: 11_800_000,
      }]
      payrollPeriod = { ...(payrollPeriod as NonNullable<typeof payrollPeriod>), dispatchers: next }
      return reply(payrollPeriod)
    },
    'PUT /api/company/dispatcher-payroll/settings': ({ body }) => {
      rate = { ...rate, ...(body as typeof rate) }
      return reply(rate)
    },
    [`GET /api/company/dispatcher-payroll/periods/${period}/dispatchers/31`]: () => reply({
      calculated: true,
      period,
      status: payrollPeriod?.status ?? 'LOCKED',
      dispatcherId: 31,
      dispatcherName: 'Nguyễn Thanh Tùng',
      baseSalaryVnd: 10_000_000,
      overtimeVndPerHour: 50_000,
      overtimeHoursPerDay: 2,
      overtimeDays: 3,
      overtimeAmountVnd: 300_000,
      kpiAmountVnd: payrollPeriod?.dispatchers[0]?.kpiAmountVnd ?? 0,
      totalSalaryVnd: payrollPeriod?.dispatchers[0]?.totalSalaryVnd ?? 10_300_000,
    }),
  })

  renderPayroll()
  await user.click(await screen.findByRole('tab', { name: 'Điều phối' }))
  expect(await screen.findByRole('group', { name: 'Mức lương điều phối' })).toBeInTheDocument()
  expect(screen.queryByLabelText(/Lương cứng mỗi/)).not.toBeInTheDocument()
  expect(screen.queryByText(/Tự động lấy lương theo vùng làm việc/)).not.toBeInTheDocument()
  expect(screen.queryByText(/Tiền tăng ca mô phỏng/)).not.toBeInTheDocument()
  expect(await screen.findByText('Tháng này chưa chốt lương')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Tính bảng lương' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(
    `POST /api/company/dispatcher-payroll/periods/${period}/calculate`,
  ))
  expect(await screen.findByRole('button', { name: 'Nguyễn Thanh Tùng' })).toBeInTheDocument()
  expect(screen.getByText('Bản nháp')).toBeInTheDocument()
  expect(screen.getByRole('columnheader', { name: 'Tiền phạt' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Nguyễn Thanh Tùng' }))
  const draftDetails = await screen.findByRole('dialog', { name: /Chi tiết lương/ })
  expect(within(draftDetails).getByRole('heading', { name: 'Điều chỉnh lương riêng' })).toBeInTheDocument()
  await user.click(within(draftDetails).getByRole('button', { name: 'Đóng' }))

  await user.click(screen.getByRole('button', { name: 'Chốt bảng lương' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Chốt bảng lương' }))

  expect(await screen.findByRole('button', { name: 'Nguyễn Thanh Tùng' })).toBeInTheDocument()
  const kpi = screen.getByRole('combobox', { name: 'KPI tháng của Nguyễn Thanh Tùng' })
  expect(kpi).toBeEnabled()
  await user.click(kpi)
  await user.click(await screen.findByRole('option', { name: 'Đạt' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(
    `PUT /api/company/dispatcher-payroll/periods/${period}/dispatchers/31`,
  ))
  expect((await screen.findAllByText('11.800.000 ₫')).length).toBeGreaterThan(0)

  await user.click(screen.getByRole('button', { name: 'Nguyễn Thanh Tùng' }))
  const details = await screen.findByRole('dialog', { name: /Chi tiết lương/ })
  expect(details).toHaveTextContent(/Tăng ca =/)
  expect(within(details).getByRole('heading', { name: 'Điều chỉnh lương riêng' })).toBeInTheDocument()
  await user.click(within(details).getByRole('button', { name: 'Đóng' }))

  await openRateDialog(user)
  await user.click(screen.getByRole('button', { name: 'Xem phiên bản đã lưu' }))
  const versions = await screen.findByRole('dialog', { name: 'Các phiên bản đã lưu' })
  expect(versions).toHaveTextContent('2026-11')
  expect(within(versions).getByRole('columnheader', { name: 'Giờ/ngày' })).toBeInTheDocument()
  expect(within(versions).getByRole('columnheader', { name: 'Ngày/tháng' })).toBeInTheDocument()
  expect(within(versions).getByRole('columnheader', { name: 'KPI tháng' })).toBeInTheDocument()
  expect(versions).toHaveTextContent('1.500.000 ₫')
  expect(versions).toHaveTextContent('Bản nháp')
  expect(within(versions).getByRole('button', { name: 'Chốt phiên bản 2026-11' })).toBeInTheDocument()
  expect(within(versions).getByRole('button', { name: 'Chọn phiên bản 2026-11' })).toBeInTheDocument()
  await user.click(within(versions).getByRole('button', { name: 'Chọn phiên bản 2026-11' }))
  expect(screen.queryByRole('dialog', { name: 'Các phiên bản đã lưu' })).not.toBeInTheDocument()
  expect(screen.getByLabelText(/Áp dụng từ tháng/)).toHaveValue('11/2026')
  const kpiBonus = screen.getByRole('spinbutton', { name: /Số tiền KPI khi đạt/ })
  await user.clear(kpiBonus)
  await user.type(kpiBonus, '2000000')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(
    'PUT /api/company/dispatcher-payroll/settings',
  ))
  const saved = calls.find((call) => call.method === 'PUT' && call.path === '/api/company/dispatcher-payroll/settings')
  expect(saved?.body).toMatchObject({ effectiveFrom: '2026-11-01', kpiAmountVnd: 2_000_000 })
  expect(saved?.body).not.toHaveProperty('overtimeVndPerHour')
  expect(screen.queryByLabelText(/Tiền mỗi giờ tăng ca/)).not.toBeInTheDocument()
})

function dispatcherPenaltyRoutes(status: 'DRAFT' | 'LOCKED', penaltyVnd: number, penaltyNote: string | null) {
  const period = currentMonth()
  const dispatcher = (penalty: number, note: string | null) => ({
    dispatcherId: 31,
    dispatcherName: 'Nguyễn Thanh Tùng',
    baseSalaryVnd: 10_000_000,
    overtimeDays: 3,
    overtimeAmountVnd: 300_000,
    kpiAmountVnd: 0,
    penaltyVnd: penalty,
    penaltyNote: note,
    totalSalaryVnd: 10_300_000 - penalty,
  })
  return {
    period,
    routes: {
      ...driverStubs(period),
      'GET /api/company/dispatcher-payroll/settings': reply([{
        id: 7, effectiveFrom: `${period}-01`, baseSalaryVnd: 10_000_000, overtimeVndPerHour: 50_000,
        overtimeHoursPerDay: 2, overtimeDaysPerMonth: 4, kpiAmountVnd: 1_500_000, periodStatus: status,
      }]),
      [`GET /api/company/dispatcher-payroll/periods/${period}`]: reply({
        period, status, kpiAmountVnd: 1_500_000, dispatchers: [dispatcher(penaltyVnd, penaltyNote)],
      }),
      [`PUT /api/company/dispatcher-payroll/periods/${period}/dispatchers/31/penalty`]: (call: { body: unknown }) => {
        const body = call.body as { penaltyVnd: number; note: string | null }
        return reply({ period, status, kpiAmountVnd: 1_500_000, dispatchers: [dispatcher(body.penaltyVnd, body.note)] })
      },
    },
  }
}

test('manager enters a penalty with its reason for one dispatcher in a draft payroll', async () => {
  const user = userEvent.setup()
  const { period, routes } = dispatcherPenaltyRoutes('DRAFT', 0, null)
  const { calls } = stubBackend(routes)

  renderPayroll()
  await user.click(await screen.findByRole('tab', { name: 'Điều phối' }))
  await user.click(await screen.findByRole('button', { name: /^Nhập tiền phạt của Nguyễn Thanh Tùng, hiện / }))
  const dialog = await screen.findByRole('dialog', { name: 'Tiền phạt · Nguyễn Thanh Tùng' })
  await user.type(within(dialog).getByLabelText('Tiền phạt'), '50000')
  await user.type(within(dialog).getByLabelText('Lý do phạt'), 'Đi muộn ca điều phối')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu tiền phạt' }))

  await waitFor(() => expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({ penaltyVnd: 50_000, note: 'Đi muộn ca điều phối' }))
  expect(calls.find((call) => call.method === 'PUT')?.path).toBe(`/api/company/dispatcher-payroll/periods/${period}/dispatchers/31/penalty`)
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Tiền phạt · Nguyễn Thanh Tùng' })).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: /^Nhập tiền phạt của Nguyễn Thanh Tùng, hiện 50.000/ })).toHaveTextContent(/50\.000/)
  expect(screen.getByRole('columnheader', { name: 'Tiền phạt' })).toBeInTheDocument()
})

test('a locked dispatcher payroll shows the penalty but does not let anyone change it', async () => {
  const { routes } = dispatcherPenaltyRoutes('LOCKED', 50_000, 'Đi muộn')
  stubBackend(routes)

  renderPayroll()
  await userEvent.setup().click(await screen.findByRole('tab', { name: 'Điều phối' }))
  expect(await screen.findByRole('button', { name: 'Nguyễn Thanh Tùng' })).toBeInTheDocument()
  expect(screen.getByRole('columnheader', { name: 'Tiền phạt' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Nhập tiền phạt của Nguyễn Thanh Tùng, hiện / })).not.toBeInTheDocument()
  expect(screen.getByText(/^50\.000/)).toBeInTheDocument()
})
