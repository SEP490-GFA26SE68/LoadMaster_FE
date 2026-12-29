import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import { afterEach, expect, test, vi } from 'vitest'

import { I18nProvider } from '@/lib/i18n'
import { openRateDialog } from '@/test/open-rate-dialog'
import { envelope, stubBackend } from '@/test/fake-backend'

import { nextMonthPeriod } from './payroll-api'
import { PayrollPage } from './PayrollPage'

// "2026-12" → "12/2026", như tiêu đề màn.
const monthLabel = (period: string) => period.split('-').reverse().join('/')

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['payroll']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'payroll',
}))

afterEach(() => vi.unstubAllGlobals())

test('manager confirms reset for all regions without calling APIBox sync', async () => {
  let reset = false
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    'GET /api/company/regional-payroll/settings': () => reply([{
      region: 'I', minimumMonthly: 5700000, minimumHourly: 27400,
      monthly: reset ? 5700000 : 7000000, hourly: reset ? 27400 : 35000,
      effectiveFrom: reset ? null : '2026-12-01',
    }]),
    'POST /api/company/regional-payroll/reset': () => { reset = true; return reply(true) },
  })
  renderPayroll()
  await userEvent.click(screen.getByRole('tab', { name: 'Lương vùng' }))
  await screen.findByText(/7\.000\.000/)
  await userEvent.click(screen.getByRole('button', { name: 'Khôi phục mặc định' }))
  expect(reset).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: 'Xác nhận khôi phục' }))
  expect(await screen.findByText('Đang dùng mức tối thiểu')).toBeInTheDocument()
  expect(calls.filter(c => c.method === 'POST').map(c => [c.path, c.body]))
    .toEqual([['/api/company/regional-payroll/reset', { effectiveFrom: nextMonthPeriod() + '-01' }]])
})

test('missing minimum wages prompt sync and disappear when rates load', async () => {
  let synced = false
  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    'GET /api/company/regional-payroll/settings': () => synced
      ? reply([{ region: 'I', monthly: 5700000, minimumMonthly: 5700000, minimumHourly: 27400, syncedAt: '2026-12-15T16:35:06Z' }])
      : { status: 409, body: { success: false, code: 'PAYROLL_MINIMUM_WAGE_MISSING' } },
    'POST /api/company/regional-payroll/sync': () => {
      synced = true
      return reply(true)
    },
  })
  renderPayroll()
  await userEvent.click(screen.getByRole('tab', { name: 'Lương vùng' }))
  expect(await screen.findByText(/Chưa có dữ liệu lương tối thiểu vùng/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Đồng bộ từ APIBox' }))
  expect(await screen.findByText('Vùng I')).toBeInTheDocument()
  expect(screen.queryByText(/Chưa có dữ liệu lương tối thiểu vùng/)).toBeNull()
  expect(screen.queryByText(/Đồng bộ lúc/)).toBeNull()
})

test('regional wage sync distinguishes APIBox quota errors', async () => {
  const error = vi.spyOn(toast, 'error')
  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    'GET /api/company/regional-payroll/settings': reply([]),
    'POST /api/company/regional-payroll/sync': { status: 502, body: {
      success: false, code: 'APIBOX_LOOKUP_FAILED', errors: { reason: 'LIMIT' },
    } },
  })
  try {
    renderPayroll()
    await userEvent.click(screen.getByRole('tab', { name: 'Lương vùng' }))
    await userEvent.click(screen.getByRole('button', { name: 'Đồng bộ từ APIBox' }))
    await waitFor(() => expect(error).toHaveBeenCalledWith(expect.stringContaining('giới hạn')))
  } finally {
    error.mockRestore()
  }
})

test('regional wage sync reports a payroll error for APIBox lookup failures', async () => {
  const error = vi.spyOn(toast, 'error')
  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    'GET /api/company/regional-payroll/settings': reply([]),
    'POST /api/company/regional-payroll/sync': { status: 502, body: { success: false, code: 'APIBOX_LOOKUP_FAILED' } },
  })
  try {
    renderPayroll()
    await userEvent.click(screen.getByRole('tab', { name: 'Lương vùng' }))
    await userEvent.click(screen.getByRole('button', { name: 'Đồng bộ từ APIBox' }))
    await waitFor(() => expect(error).toHaveBeenCalledWith('Không thể đồng bộ lương tối thiểu tháng và giờ từ APIBox. Vui lòng thử lại sau.'))
  } finally {
    error.mockRestore()
  }
})

test('manager can create, edit and remove a regional rate above the 2027 floor', async () => {
  const root = '/api/company/regional-payroll'
  const month = nextMonthPeriod()
  const effectiveFrom = `${month}-01`
  let custom: number | null = null
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`POST ${root}/sync`]: reply(true),
    [`GET ${root}/settings`]: () => reply([
      { region: 'I', minimumMonthly: 5700000, minimumHourly: 27400, decree: '399/2026/NĐ-CP', monthly: 6300000, effectiveFrom: '2026-12-01' },
      { region: 'II', minimumMonthly: 5080000, minimumHourly: 24400, hourly: custom ? 35000 : 24400, monthly: custom ?? 5080000, effectiveFrom: custom ? effectiveFrom : null },
    ]),
    [`PUT ${root}/II`]: call => {
      custom = (call.body as { monthly: number }).monthly
      return reply(custom)
    },
    [`DELETE ${root}/II`]: () => {
      custom = null
      return reply(true)
    },
  })
  const user = userEvent.setup()
  renderPayroll()
  expect(screen.getByText('Đặt đơn giá, tính lương cho tài xế, điều phối viên và nhân viên kho, rồi chốt từng tháng.')).toBeInTheDocument()
  await user.click(screen.getByRole('tab', { name: 'Lương vùng' }))
  expect(screen.queryByText(/chưa có vùng/)).toBeNull()
  expect(await screen.findByText(/Tối thiểu theo giờ.*27\.400/)).toBeInTheDocument()
  expect(screen.getByText(/399\/2026\/NĐ-CP/)).toBeInTheDocument()
  expect(screen.queryByText(/Dữ liệu khởi tạo/)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Đồng bộ từ APIBox' }))
  await waitFor(() => expect(calls.filter(c => c.path === `${root}/settings`).length).toBeGreaterThan(1))
  expect(calls.some(c => c.path === `${root}/sync` && c.method === 'POST')).toBe(true)
  await user.click(await screen.findByRole('button', { name: 'Đặt lương vùng II' }))
  expect(calls.find(c => c.path === `${root}/settings`)?.query).toEqual({ month: effectiveFrom })
  expect(screen.queryByRole('button', { name: 'Xóa lương vùng I' })).not.toBeInTheDocument()
  async function save(value: string) {
    fireEvent.change(screen.getByLabelText(/Lương công ty/), { target: { value } })
    await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  }
  await save('5079999')
  expect(await screen.findByText(/ít nhất 5.080.000/)).toBeInTheDocument()
  expect(calls.some(c => c.method === 'PUT')).toBe(false)
  fireEvent.change(screen.getByLabelText(/Đơn giá giờ/), { target: { value: '24399' } })
  await save('6200000')
  expect(await screen.findByText(/ít nhất 24.400/)).toBeInTheDocument()
  expect(calls.some(c => c.method === 'PUT')).toBe(false)
  fireEvent.change(screen.getByLabelText(/Đơn giá giờ/), { target: { value: '35000' } })
  await save('6200000')
  await user.click(await screen.findByRole('button', { name: 'Sửa lương vùng II' }))
  await save('6500000')
  await user.click(await screen.findByRole('button', { name: 'Xóa lương vùng II' }))
  expect(calls.some(c => c.method === 'DELETE')).toBe(false)
  await user.click(screen.getByRole('button', { name: 'Xác nhận xóa' }))
  expect(await screen.findByRole('button', { name: 'Đặt lương vùng II' })).toBeInTheDocument()
  expect(calls.filter(c => c.method === 'PUT').map(c => c.body)).toEqual([
    { effectiveFrom, monthly: 6200000, hourly: 35000 }, { effectiveFrom, monthly: 6500000, hourly: 35000 },
  ])
  expect(calls.find(c => c.method === 'DELETE')?.query).toEqual({ effectiveFrom })
})

test.each([false, true])('regional rates in the current month with locked=%s', async locked => {
  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    'GET /api/company/regional-payroll/settings': () => reply([
      { region: 'II', minimumMonthly: 4730000, minimumHourly: 22700, monthly: 4730000, effectiveFrom: null, locked },
    ]),
  })
  renderPayroll()
  await userEvent.click(screen.getByRole('tab', { name: 'Lương vùng' }))
  const month = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit' }).format(new Date())
  fireEvent.change(screen.getByLabelText('Tháng áp dụng'), { target: { value: month } })
  await screen.findByText('Vùng II')
  if (locked) {
    expect(screen.getByText(/đã chốt lương/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đặt lương vùng II' })).toBeNull()
  } else {
    expect(screen.getByRole('button', { name: 'Đặt lương vùng II' })).toBeInTheDocument()
  }
})

function reply(data: unknown) {
  return { body: envelope(data) }
}

async function chooseSavedVersion(user: ReturnType<typeof userEvent.setup>, month: string) {
  await openRateDialog(user)
  await user.click(await screen.findByRole('button', { name: 'Xem phiên bản đã lưu' }))
  const dialog = await screen.findByRole('dialog', { name: 'Các phiên bản đã lưu' })
  await user.click(within(dialog).getByRole('button', { name: `Chọn phiên bản ${month}` }))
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

test('shows an unclosed period message instead of the most recently locked payroll', async () => {
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const previousDate = new Date(date.getFullYear(), date.getMonth() - 1, 1)
  const previousPeriod = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`

  stubBackend({
    'GET /api/company/payroll/settings': reply([{
      id: 4,
      effectiveFrom: `${previousPeriod}-01`,
      baseSalaryVnd: 8_000_000,
      rateVndPerKg: 100,
      commissionPercent: 15,
      handlingFeeVndPerKg: 150,
      handlingDriverPercent: 85,
      periodStatus: 'LOCKED',
    }]),
    [`GET /api/company/payroll/periods/${period}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
    [`GET /api/company/payroll/periods/${previousPeriod}`]: reply({
      period: previousPeriod,
      status: 'LOCKED',
      drivers: [{ driverId: 21, driverName: 'Older Month Driver', baseSalaryVnd: 8_000_000, totalKg: 500, kgAmountVnd: 50_000, handlingAmountVnd: 120_000, totalSalaryVnd: 8_170_000 }],
    }),
  })

  renderPayroll()

  expect(await screen.findByText('Tháng này chưa chốt lương')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Older Month Driver' })).not.toBeInTheDocument()
})

test('shows the selected draft payroll table before it is locked', async () => {
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

  stubBackend({
    'GET /api/company/payroll/settings': reply([{
      id: 4,
      effectiveFrom: `${period}-01`,
      baseSalaryVnd: 8_000_000,
      rateVndPerKg: 100,
      commissionPercent: 15,
      handlingFeeVndPerKg: 150,
      handlingDriverPercent: 85,
      periodStatus: 'DRAFT',
    }]),
    [`GET /api/company/payroll/periods/${period}`]: reply({
      period,
      status: 'DRAFT',
      drivers: [{ driverId: 21, driverName: 'Draft Month Driver', baseSalaryVnd: 8_000_000, totalKg: 500, kgAmountVnd: 50_000, handlingAmountVnd: 120_000, totalSalaryVnd: 8_170_000 }],
    }),
  })

  renderPayroll()

  expect(await screen.findByRole('button', { name: 'Draft Month Driver' })).toBeInTheDocument()
  expect(screen.queryByText('Tháng này chưa chốt lương')).not.toBeInTheDocument()
})

test('calculates and shows a future draft but does not allow locking it', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const currentPeriod = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const futurePeriod = nextMonthPeriod(date)
  const futureDrivers = [
    { driverId: 21, driverName: 'Driver A', baseSalaryVnd: 12_000_000, totalKg: 0, kgAmountVnd: 0, handlingAmountVnd: 0, totalSalaryVnd: 12_000_000 },
    { driverId: 22, driverName: 'Driver B', baseSalaryVnd: 0, totalKg: 0, kgAmountVnd: 0, handlingAmountVnd: 0, totalSalaryVnd: 0 },
  ]
  let futurePayroll = { period: futurePeriod, status: 'DRAFT', drivers: futureDrivers }
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([{
      id: 4,
      effectiveFrom: `${currentPeriod}-01`,
      baseSalaryVnd: 8_000_000,
      rateVndPerKg: 100,
      commissionPercent: 15,
      handlingFeeVndPerKg: 150,
      handlingDriverPercent: 85,
      periodStatus: 'DRAFT',
    }, {
      id: 5,
      effectiveFrom: `${futurePeriod}-01`,
      baseSalaryVnd: 0,
      rateVndPerKg: 0,
      commissionPercent: 0,
      handlingFeeVndPerKg: 0,
      handlingDriverPercent: 0,
      periodStatus: 'DRAFT',
    }]),
    [`GET /api/company/payroll/periods/${currentPeriod}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
    [`GET /api/company/payroll/periods/${futurePeriod}`]: () => reply(futurePayroll),
    [`POST /api/company/payroll/periods/${futurePeriod}/calculate`]: () => reply(futurePayroll),
    [`POST /api/company/payroll/periods/${futurePeriod}/lock`]: () => reply({ ...futurePayroll, status: 'LOCKED' }),
  })

  renderPayroll()
  fireEvent.change(screen.getByLabelText('Kỳ lương'), { target: { value: futurePeriod } })

  expect(await screen.findByRole('button', { name: 'Driver A' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Driver B' })).toBeInTheDocument()
  const lockButton = screen.getByRole('button', { name: 'Chốt bảng lương' })
  expect(lockButton).toBeDisabled()
  expect(screen.getByText('Chỉ được chốt bảng lương từ tháng hiện tại trở về trước.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tính lại bảng lương' })).toBeEnabled()

  await user.click(screen.getByRole('button', { name: 'Tính lại bảng lương' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(`POST /api/company/payroll/periods/${futurePeriod}/calculate`))
  await user.click(lockButton)
  expect(calls.map(({ method, path }) => `${method} ${path}`)).not.toContain(`POST /api/company/payroll/periods/${futurePeriod}/lock`)

  await openRateDialog(user)
  await user.click(screen.getByRole('button', { name: 'Xem phiên bản đã lưu' }))
  const versionsDialog = await screen.findByRole('dialog', { name: 'Các phiên bản đã lưu' })
  expect(within(versionsDialog).getByRole('button', { name: `Chốt phiên bản ${futurePeriod}` })).toBeDisabled()
})

test('loads company pay rates, calculates a monthly payroll, and shows the driver statement after locking', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const drivers = [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 500, kgAmountVnd: 50_000, handlingAmountVnd: 120_000, totalSalaryVnd: 8_170_000 }]
  let payrollPeriod: { period: string; status: string; drivers: typeof drivers } | null = null
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: '2026-11-01', baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85 },
    ]),
    [`GET /api/company/payroll/periods/${period}`]: () => payrollPeriod
      ? reply(payrollPeriod)
      : { status: 404, body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' } },
    [`POST /api/company/payroll/periods/${period}/calculate`]: () => {
      payrollPeriod = { period, status: 'DRAFT', drivers }
      return reply(payrollPeriod)
    },
    [`POST /api/company/payroll/periods/${period}/lock`]: () => {
      payrollPeriod = { period, status: 'LOCKED', drivers }
      return reply(payrollPeriod)
    },
    [`GET /api/company/payroll/periods/${period}/drivers/21`]: reply({
      calculated: true,
      period,
      status: 'LOCKED',
      driverId: 21,
      driverName: 'Nguyen Van An',
      baseSalaryVnd: 8_000_000,
      totalKg: 500,
      rateVndPerKg: 100,
      kgAmountVnd: 50_000,
      commissionPercent: 15,
      handlingFeeVndPerKg: 150,
      handlingDriverPercent: 85,
      handlingAmountVnd: 120_000,
      totalSalaryVnd: 8_170_000,
      trips: [{ tripId: 42, tripCode: 'TRIP-0042', planKg: 1_000, sharePercent: 50, allocatedKg: 500, kgAmountVnd: 50_000, handlingAmountVnd: 120_000, totalAmountVnd: 170_000 }],
    }),
  })

  renderPayroll()
  expect(await screen.findByText('Tháng này chưa chốt lương')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Tính bảng lương' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(`POST /api/company/payroll/periods/${period}/calculate`))
  expect(await screen.findByRole('button', { name: 'Nguyen Van An' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Chốt bảng lương' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Chốt bảng lương' }))

  expect(await screen.findByRole('button', { name: 'Nguyen Van An' })).toBeInTheDocument()
  expect(screen.getAllByText('8.170.000 ₫').length).toBeGreaterThan(0)
  await user.click(screen.getByRole('button', { name: 'Nguyen Van An' }))
  expect(await screen.findByText('TRIP-0042')).toBeInTheDocument()
  expect(await screen.findByText('Khối lượng phương án')).toBeInTheDocument()
  expect(screen.getAllByText('Tiền bốc dỡ').length).toBeGreaterThan(0)
  expect(calls.map(({ method, path }) => `${method} ${path}`)).not.toContain('GET /api/company/payroll/trips/42/drivers')
  expect(screen.queryByText('Tài xế cùng tính lương chuyến này')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Lưu phân công' })).not.toBeInTheDocument()
})

test('starts a driver base salary adjustment after the selected payroll month', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const currentPeriod = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const selectedDate = new Date(date.getFullYear(), date.getMonth() + 3, 1)
  const period = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}`
  const effectiveMonth = nextMonthPeriod(selectedDate)
  let savedEffectiveFrom: string | null = null
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: `${currentPeriod}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85 },
    ]),
    [`GET /api/company/payroll/periods/${currentPeriod}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
    [`GET /api/company/payroll/periods/${period}`]: reply({
      period,
      status: 'LOCKED',
      drivers: [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 500, kgAmountVnd: 50_000, handlingAmountVnd: 120_000, totalSalaryVnd: 8_170_000 }],
    }),
    [`GET /api/company/payroll/periods/${period}/drivers/21`]: reply({
      calculated: true,
      period,
      status: 'LOCKED',
      driverId: 21,
      driverName: 'Nguyen Van An',
      baseSalaryVnd: 8_000_000,
      totalKg: 500,
      rateVndPerKg: 100,
      kgAmountVnd: 50_000,
      commissionPercent: 15,
      handlingFeeVndPerKg: 150,
      handlingDriverPercent: 85,
      handlingAmountVnd: 120_000,
      totalSalaryVnd: 8_170_000,
      trips: [],
    }),
    'PUT /api/company/payroll/drivers/21/base-salary': ({ body }) => {
      if ((body as { baseSalaryVnd: number }).baseSalaryVnd === 5500000) {
        return { status: 400, body: { success: false, code: 'PAYROLL_BELOW_REGIONAL_MINIMUM',
          errors: { region: 'I', month: '01/2027', minimum: 5700000 } } }
      }
      savedEffectiveFrom = (body as { effectiveFrom: string }).effectiveFrom
      return reply({
      id: 1,
      driverId: 21,
      driverName: 'Nguyen Van An',
        effectiveFrom: savedEffectiveFrom,
      baseSalaryVnd: 9_500_000,
      })
    },
  })

  renderPayroll()
  fireEvent.change(screen.getByLabelText('Kỳ lương'), { target: { value: period } })
  expect(await screen.findByRole('button', { name: 'Nguyen Van An' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Nguyen Van An' }))

  expect(await screen.findByRole('region', { name: 'Điều chỉnh lương riêng' })).toBeInTheDocument()
  expect(screen.getByText(new RegExp(`Áp dụng từ tháng sau \\(${effectiveMonth}\\)`))).toBeInTheDocument()
  const input = screen.getByLabelText(/Mức lương mới/)
  await user.type(input, '5500000')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương mới' }))
  expect(await screen.findByText(/vùng I.*01\/2027.*5\.700\.000/)).toBeInTheDocument()
  await user.clear(input)
  await user.type(input, '9500000')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương mới' }))

  expect(await screen.findByText('Đã lưu lương riêng cho tài xế từ tháng sau.')).toBeInTheDocument()
  await waitFor(() => expect(savedEffectiveFrom).toBe(`${effectiveMonth}-01`))
  expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain('PUT /api/company/payroll/drivers/21/base-salary')
})

/** Ô tháng hiện mm/yyyy; min nằm ở ô tháng của trình duyệt sau nút mở bảng chọn. */
const monthPicker = (input: HTMLElement) => input.parentElement?.querySelector('input[type="month"]')
const monthText = (period: string) => `${period.slice(5)}/${period.slice(0, 4)}`

test('new role rates start no earlier than regional payroll and respect the next month rule', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const currentMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const nextMonth = nextMonthPeriod(date)

  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
  })

  const { unmount } = renderPayroll()
  await openRateDialog(user)
  const inputNew = await screen.findByLabelText(/Áp dụng từ tháng/)
  const firstMonth = currentMonth < '2026-01' ? '2026-01' : currentMonth
  expect(monthPicker(inputNew)).toHaveAttribute('min', firstMonth)
  expect(inputNew).toHaveValue(monthText(firstMonth))

  unmount()

  stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: `${currentMonth}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85 },
    ]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
  })

  renderPayroll()
  await openRateDialog(user)
  const inputExisting = await screen.findByLabelText(/Áp dụng từ tháng/)
  await waitFor(() => expect(monthPicker(inputExisting)).toHaveAttribute('min', nextMonth))
  expect(inputExisting).toHaveValue(monthText(nextMonth))
})

test('displays translated error message when createPayrollRate fails because effective date is too early', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const currentMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
    'PUT /api/company/payroll/settings': {
      status: 400,
      body: { success: false, code: 'PAYROLL_RATE_EFFECTIVE_DATE_TOO_EARLY', message: 'Too early' },
    },
  })

  renderPayroll()
  await openRateDialog(user)
  const perKgInput = await screen.findByLabelText(/Cước theo khối lượng/)
  expect(screen.queryByLabelText(/Lương cứng mỗi/)).not.toBeInTheDocument()
  expect(screen.queryByText(/Tự động lấy lương theo vùng làm việc/)).not.toBeInTheDocument()
  const commissionInput = screen.getByLabelText(/Hoa hồng tài xế trên cước/)
  const handlingFeeInput = screen.getByLabelText(/Phí bốc dỡ/)
  const handlingPercentInput = screen.getByLabelText(/Tài xế hưởng phí bốc dỡ/)

  await user.type(perKgInput, '100')
  await user.type(commissionInput, '15')
  await user.type(handlingFeeInput, '150')
  await user.type(handlingPercentInput, '85')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))

  expect(await screen.findByText('Mức lương mới chỉ được áp dụng từ tháng sau (hoặc từ tháng này đối với công ty mới).')).toBeInTheDocument()
})

test('rate form says what is wrong: required, too many decimals, above 100', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const currentMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
  })

  renderPayroll()
  await openRateDialog(user)
  await user.type(await screen.findByLabelText(/Cước theo khối lượng/), '40000')
  await user.type(screen.getByLabelText(/Hoa hồng tài xế trên cước/), '0.2222')
  await user.type(screen.getByLabelText(/Tài xế hưởng phí bốc dỡ/), '101')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))

  expect(await screen.findAllByText('Vui lòng nhập giá trị.')).toHaveLength(1) // phí bốc dỡ để trống
  expect(screen.getByText('Phần trăm tối đa hai chữ số thập phân, ví dụ 15 hoặc 15,25.')).toBeInTheDocument()
  expect(screen.getByText('Phần trăm phải từ 0 đến 100.')).toBeInTheDocument()
})

test('clicking a saved rate version populates form for editing and allows updating it', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const currentMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const nextMonth = nextMonthPeriod(date)

  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: `${nextMonth}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85 },
    ]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
    'PUT /api/company/payroll/settings': reply({
      id: 4,
      effectiveFrom: `${nextMonth}-01`,
      baseSalaryVnd: 9_000_000,
      rateVndPerKg: 100,
      commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85,
    }),
  })

  renderPayroll()
  await chooseSavedVersion(user, nextMonth)

  const perKgInput = screen.getByLabelText(/Cước theo khối lượng/)
  expect(perKgInput).toHaveValue(100)
  expect(screen.queryByLabelText(/Lương cứng mỗi/)).not.toBeInTheDocument()
  await user.clear(perKgInput)
  await user.type(perKgInput, '150')
  const saveButton = screen.getByRole('button', { name: 'Lưu mức lương' })
  await waitFor(() => expect(saveButton).not.toBeDisabled())
  await user.click(saveButton)

  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain('PUT /api/company/payroll/settings'))
})

test('clicking lock period opens confirmation dialog warning that the month cannot be changed', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${period}`]: reply({
      period,
      status: 'DRAFT',
      drivers: [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 500, kgAmountVnd: 50_000, handlingAmountVnd: 120_000, totalSalaryVnd: 8_170_000 }],
    }),
    [`POST /api/company/payroll/periods/${period}/lock`]: reply({
      period,
      status: 'LOCKED',
      drivers: [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 500, kgAmountVnd: 50_000, handlingAmountVnd: 120_000, totalSalaryVnd: 8_170_000 }],
    }),
  })

  renderPayroll()
  const lockButton = await screen.findByRole('button', { name: 'Chốt bảng lương' })
  await user.click(lockButton)

  const dialog = await screen.findByRole('dialog', { name: `Chốt bảng lương kỳ ${monthLabel(period)}?` })
  expect(dialog).toBeInTheDocument()
  expect(screen.getByText(/phiên bản đang chốt/i)).toBeInTheDocument()
  expect(calls.map(({ method, path }) => `${method} ${path}`)).not.toContain(`POST /api/company/payroll/periods/${period}/lock`)

  const confirmButton = within(dialog).getByRole('button', { name: 'Chốt bảng lương' })
  await user.click(confirmButton)

  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(`POST /api/company/payroll/periods/${period}/lock`))
})

test('deletes a draft before editing its saved rate and calculating again', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const draft = {
    period,
    status: 'DRAFT',
    drivers: [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 0, kgAmountVnd: 0, handlingAmountVnd: 0, totalSalaryVnd: 8_000_000 }],
  }
  let deleted = false
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: `${period}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85 },
    ]),
    [`GET /api/company/payroll/periods/${period}`]: () => deleted
      ? { status: 404, body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' } }
      : reply(draft),
    [`DELETE /api/company/payroll/periods/${period}`]: () => {
      deleted = true
      return reply(null)
    },
    'PUT /api/company/payroll/settings': ({ body }) => reply({ id: 4, ...(body as object) }),
    [`POST /api/company/payroll/periods/${period}/calculate`]: reply(draft),
  })

  renderPayroll()
  const deleteButton = await screen.findByRole('button', { name: 'Xóa bản nháp' })
  await user.click(deleteButton)
  expect(calls.map(({ method, path }) => `${method} ${path}`)).not.toContain(`DELETE /api/company/payroll/periods/${period}`)
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa bản nháp' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(`DELETE /api/company/payroll/periods/${period}`))
  expect(await screen.findByText('Tháng này chưa chốt lương')).toBeInTheDocument()

  await chooseSavedVersion(user, period)
  const perKg = screen.getByRole('spinbutton', { name: /Cước theo khối lượng/ })
  await user.clear(perKg)
  await user.type(perKg, '110')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain('PUT /api/company/payroll/settings'))
  await user.click(screen.getByRole('button', { name: 'Tính bảng lương' }))
  await waitFor(() => expect(calls.map(({ method, path }) => `${method} ${path}`)).toContain(`POST /api/company/payroll/periods/${period}/calculate`))
})

test('refreshes a later draft after its saved company rate changes', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const currentMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const nextMonth = nextMonthPeriod(date)
  let salary = 20_000
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': () => reply([
      { id: 4, effectiveFrom: `${currentMonth}-01`, baseSalaryVnd: 0, rateVndPerKg: salary, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85 },
    ]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
    [`GET /api/company/payroll/periods/${nextMonth}`]: () => reply({
      period: nextMonth,
      status: 'DRAFT',
      drivers: [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 0, totalKg: 1, kgAmountVnd: salary, handlingAmountVnd: 0, totalSalaryVnd: salary }],
    }),
    'PUT /api/company/payroll/settings': ({ body }) => {
      salary = (body as { rateVndPerKg: number }).rateVndPerKg
      return reply({ id: 4, ...(body as object) })
    },
  })

  renderPayroll()
  await screen.findByRole('button', { name: 'Sửa mức lương' })
  fireEvent.change(screen.getByLabelText('Kỳ lương'), { target: { value: nextMonth } })
  expect(await screen.findByRole('button', { name: 'Nguyen Van An' })).toBeInTheDocument()
  expect(screen.getAllByText('20.000 ₫').length).toBeGreaterThan(0)
  await chooseSavedVersion(user, currentMonth)
  const perKgInput = screen.getByRole('spinbutton', { name: /Cước theo khối lượng/ })
  await user.clear(perKgInput)
  await user.type(perKgInput, '30000')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))

  await waitFor(() => expect(calls.filter((call) => call.method === 'GET' && call.path === `/api/company/payroll/periods/${nextMonth}`).length).toBeGreaterThan(1))
  expect(screen.getByRole('button', { name: 'Nguyen Van An' })).toBeInTheDocument()
  expect(screen.getAllByText('30.000 ₫').length).toBeGreaterThan(0)
})

test('does not allow locking a later saved version before its month starts', async () => {
  const user = userEvent.setup()
  const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  const nextMonth = nextMonthPeriod()
  const nextDrivers = [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 9_000_000, totalKg: 0, kgAmountVnd: 0, handlingAmountVnd: 0, totalSalaryVnd: 9_000_000 }]
  let nextPeriod: { period: string; status: string; drivers: typeof nextDrivers } | null = null
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: `${currentMonth}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85, periodStatus: 'LOCKED' },
      { id: 5, effectiveFrom: `${nextMonth}-01`, baseSalaryVnd: 9_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85, periodStatus: null },
    ]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: reply({
      period: currentMonth,
      status: 'LOCKED',
      drivers: [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 0, kgAmountVnd: 0, handlingAmountVnd: 0, totalSalaryVnd: 8_000_000 }],
    }),
    [`GET /api/company/payroll/periods/${nextMonth}`]: () => nextPeriod
      ? reply(nextPeriod)
      : { status: 404, body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' } },
    [`POST /api/company/payroll/periods/${nextMonth}/calculate`]: () => {
      nextPeriod = { period: nextMonth, status: 'DRAFT', drivers: nextDrivers }
      return reply(nextPeriod)
    },
    [`POST /api/company/payroll/periods/${nextMonth}/lock`]: () => {
      nextPeriod = { period: nextMonth, status: 'LOCKED', drivers: nextDrivers }
      return reply(nextPeriod)
    },
  })

  renderPayroll()
  expect(await screen.findByText(`Bảng lương tháng ${monthLabel(currentMonth)}`)).toBeInTheDocument()
  await openRateDialog(user)
  await user.click(screen.getByRole('button', { name: 'Xem phiên bản đã lưu' }))
  const versions = await screen.findByRole('dialog', { name: 'Các phiên bản đã lưu' })
  expect(versions).toHaveTextContent('Đã chốt')
  expect(versions).toHaveTextContent('Bản nháp')
  expect(within(versions).getByRole('button', { name: `Chốt phiên bản ${nextMonth}` })).toBeDisabled()
  expect(calls.map(({ method, path }) => `${method} ${path}`)).not.toContain(`POST /api/company/payroll/periods/${nextMonth}/calculate`)
  expect(calls.map(({ method, path }) => `${method} ${path}`)).not.toContain(`POST /api/company/payroll/periods/${nextMonth}/lock`)
})

test('shows KPI target and bonus on the same row as commission in the saved versions dialog', async () => {
  const user = userEvent.setup()
  const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  const nextMonth = nextMonthPeriod()
  stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: `${currentMonth}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85, kpiTargetKg: 200, kpiBonusVnd: 150_000, periodStatus: 'DRAFT' },
      { id: 5, effectiveFrom: `${nextMonth}-01`, baseSalaryVnd: 9_000_000, rateVndPerKg: 100, commissionPercent: 12, handlingFeeVndPerKg: 150, handlingDriverPercent: 85, kpiTargetKg: null, kpiBonusVnd: 0, periodStatus: 'DRAFT' },
    ]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: { status: 404, body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' } },
  })

  renderPayroll()
  await openRateDialog(user)
  await user.click(await screen.findByRole('button', { name: 'Xem phiên bản đã lưu' }))
  const dialog = await screen.findByRole('dialog', { name: 'Các phiên bản đã lưu' })

  const withKpi = within(within(dialog).getByRole('button', { name: `Chọn phiên bản ${currentMonth}` }))
  expect(withKpi.getByText('Hoa hồng')).toBeInTheDocument()
  expect(withKpi.getByText('Chỉ tiêu KPI')).toBeInTheDocument()
  expect(withKpi.getByText('Thưởng KPI')).toBeInTheDocument()
  expect(withKpi.getByText('15%')).toBeInTheDocument()
  expect(withKpi.getByText(/150\.000/)).toBeInTheDocument()

  const withoutKpi = within(within(dialog).getByRole('button', { name: `Chọn phiên bản ${nextMonth}` }))
  expect(withoutKpi.getByText('12%')).toBeInTheDocument()
  expect(withoutKpi.getAllByText('—')).toHaveLength(2)
})

test('lets the manager look back at any locked month while several months stay locked', async () => {
  const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  const nextMonth = nextMonthPeriod()
  const board = (period: string, name: string, salary: number) => reply({
    period,
    status: 'LOCKED',
    drivers: [{ driverId: 21, driverName: name, baseSalaryVnd: salary, totalKg: 0, kgAmountVnd: 0, handlingAmountVnd: 0, totalSalaryVnd: salary }],
  })
  stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: `${currentMonth}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85, periodStatus: 'LOCKED' },
      { id: 5, effectiveFrom: `${nextMonth}-01`, baseSalaryVnd: 9_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85, periodStatus: 'LOCKED' },
    ]),
    [`GET /api/company/payroll/periods/${currentMonth}`]: board(currentMonth, 'Tai xe thang nay', 8_000_000),
    [`GET /api/company/payroll/periods/${nextMonth}`]: board(nextMonth, 'Tai xe thang sau', 9_000_000),
  })

  renderPayroll()
  expect(await screen.findByText(`Bảng lương tháng ${monthLabel(currentMonth)}`)).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('Kỳ lương'), { target: { value: nextMonth } })
  expect(await screen.findByText(`Bảng lương tháng ${monthLabel(nextMonth)}`)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tai xe thang sau' })).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('Kỳ lương'), { target: { value: currentMonth } })
  expect(await screen.findByText(`Bảng lương tháng ${monthLabel(currentMonth)}`)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tai xe thang nay' })).toBeInTheDocument()
})

test('shows the KPI bonus field for a positive target and sends both KPI values on save', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${period}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
    'PUT /api/company/payroll/settings': ({ body }) => reply({ id: 1, ...(body as object) }),
  })

  renderPayroll()
  await openRateDialog(user)
  const target = await screen.findByRole('spinbutton', { name: 'Chỉ tiêu KPI (kg/tháng)' })
  expect(screen.queryByRole('spinbutton', { name: 'Tiền thưởng KPI (₫)' })).not.toBeInTheDocument()

  fireEvent.change(target, { target: { value: '0' } })
  expect(screen.queryByRole('spinbutton', { name: 'Tiền thưởng KPI (₫)' })).not.toBeInTheDocument()
  fireEvent.change(target, { target: { value: '1234.12' } })
  const bonus = await screen.findByRole('spinbutton', { name: 'Tiền thưởng KPI (₫)' })
  await user.type(bonus, '2500000.25')

  await user.type(screen.getByRole('spinbutton', { name: 'Cước theo khối lượng' }), '100')
  await user.type(screen.getByRole('spinbutton', { name: 'Hoa hồng tài xế trên cước' }), '15')
  await user.type(screen.getByRole('spinbutton', { name: 'Phí bốc dỡ' }), '150')
  await user.type(screen.getByRole('spinbutton', { name: 'Tài xế hưởng phí bốc dỡ' }), '85')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))

  await waitFor(() => expect(calls.find((call) => call.method === 'PUT' && call.path === '/api/company/payroll/settings')?.body).toStrictEqual({
    effectiveFrom: `${period < '2026-01' ? '2026-01' : period}-01`,
    rateVndPerKg: 100,
    commissionPercent: 15,
    handlingFeeVndPerKg: 150,
    handlingDriverPercent: 85,
    kpiTargetKg: 1234.12,
    kpiBonusVnd: 2_500_000.25,
  }))
})

test('rate form gives a separate correction for each invalid KPI field', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${period}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
  })

  renderPayroll()
  await openRateDialog(user)
  await user.type(await screen.findByRole('spinbutton', { name: 'Cước theo khối lượng' }), '100')
  await user.type(screen.getByRole('spinbutton', { name: 'Hoa hồng tài xế trên cước' }), '15')
  await user.type(screen.getByRole('spinbutton', { name: 'Phí bốc dỡ' }), '150')
  await user.type(screen.getByRole('spinbutton', { name: 'Tài xế hưởng phí bốc dỡ' }), '85')
  const target = screen.getByRole('spinbutton', { name: 'Chỉ tiêu KPI (kg/tháng)' })

  fireEvent.change(target, { target: { value: '0' } })
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  expect(await screen.findByText('Chỉ tiêu KPI phải lớn hơn 0 kg.')).toBeInTheDocument()

  fireEvent.change(target, { target: { value: '1.234' } })
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  expect(await screen.findByText('Chỉ tiêu KPI tối đa hai chữ số thập phân.')).toBeInTheDocument()

  fireEvent.change(target, { target: { value: '10' } })
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  expect(await screen.findByText('Có chỉ tiêu KPI thì phải nhập tiền thưởng KPI.')).toBeInTheDocument()

  const bonus = screen.getByRole('spinbutton', { name: 'Tiền thưởng KPI (₫)' })
  fireEvent.change(bonus, { target: { value: '0' } })
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  expect(await screen.findByText('Tiền thưởng KPI phải lớn hơn 0.')).toBeInTheDocument()
  fireEvent.change(bonus, { target: { value: '1.234' } })
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  expect(await screen.findByText('Tiền thưởng KPI tối đa hai chữ số thập phân.')).toBeInTheDocument()
})

test('shows the translated backend error when KPI bonus is rejected', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

  stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    [`GET /api/company/payroll/periods/${period}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
    'PUT /api/company/payroll/settings': {
      status: 400,
      body: { success: false, code: 'PAYROLL_KPI_BONUS_REQUIRED', message: 'invalid KPI bonus' },
    },
  })

  renderPayroll()
  await openRateDialog(user)
  await user.type(await screen.findByRole('spinbutton', { name: 'Cước theo khối lượng' }), '100')
  await user.type(screen.getByRole('spinbutton', { name: 'Hoa hồng tài xế trên cước' }), '15')
  await user.type(screen.getByRole('spinbutton', { name: 'Phí bốc dỡ' }), '150')
  await user.type(screen.getByRole('spinbutton', { name: 'Tài xế hưởng phí bốc dỡ' }), '85')
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Chỉ tiêu KPI (kg/tháng)' }), { target: { value: '10' } })
  await user.type(screen.getByRole('spinbutton', { name: 'Tiền thưởng KPI (₫)' }), '1')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))

  expect(await screen.findByText('Đã nhập chỉ tiêu KPI thì phải nhập tiền thưởng KPI lớn hơn 0')).toBeInTheDocument()
})

test('restores saved KPI settings when editing a rate version', async () => {
  const user = userEvent.setup()
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const nextMonth = nextMonthPeriod(date)

  stubBackend({
    'GET /api/company/payroll/settings': reply([{
      id: 4,
      effectiveFrom: `${nextMonth}-01`,
      baseSalaryVnd: 8_000_000,
      rateVndPerKg: 100,
      commissionPercent: 15,
      handlingFeeVndPerKg: 150,
      handlingDriverPercent: 85,
      kpiTargetKg: 25000.5,
      kpiBonusVnd: 1_500_000,
    }]),
    [`GET /api/company/payroll/periods/${period}`]: {
      status: 404,
      body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'not found' },
    },
  })

  renderPayroll()
  await chooseSavedVersion(user, nextMonth)
  expect(screen.getByRole('spinbutton', { name: 'Chỉ tiêu KPI (kg/tháng)' })).toHaveValue(25000.5)
  expect(screen.getByRole('spinbutton', { name: 'Tiền thưởng KPI (₫)' })).toHaveValue(1_500_000)
})

test('shows total kilograms and KPI achievement with the server bonus in payroll results', async () => {
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  stubBackend({
    'GET /api/company/payroll/settings': reply([{
      id: 4,
      effectiveFrom: `${period}-01`,
      baseSalaryVnd: 8_000_000,
      rateVndPerKg: 100,
      commissionPercent: 15,
      handlingFeeVndPerKg: 150,
      handlingDriverPercent: 85,
      kpiTargetKg: 1000,
      kpiBonusVnd: 250_000,
    }]),
    [`GET /api/company/payroll/periods/${period}`]: reply({
      period,
      status: 'LOCKED',
      drivers: [
        { driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 1200, kgAmountVnd: 60_000, handlingAmountVnd: 50_000, kpiAchieved: true, kpiAmountVnd: 250_000, totalSalaryVnd: 8_360_000 },
        { driverId: 22, driverName: 'Tran Van Binh', baseSalaryVnd: 8_000_000, totalKg: 900, kgAmountVnd: 45_000, handlingAmountVnd: 50_000, kpiAchieved: false, kpiAmountVnd: 0, totalSalaryVnd: 8_095_000 },
      ],
    }),
  })

  renderPayroll()
  expect(await screen.findByRole('columnheader', { name: 'Tổng kg' })).toBeInTheDocument()
  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
  expect(headers).toEqual(['Tài xế', 'Lương áp dụng', 'Tổng kg', 'Tiền cước theo kg', 'Tiền bốc dỡ', 'Thưởng KPI', 'Tiền phạt', 'Tổng lương'])
  expect(screen.getByRole('columnheader', { name: 'Thưởng KPI' })).toBeInTheDocument()
  const achievedRow = screen.getByRole('button', { name: 'Nguyen Van An' }).closest('tr')
  const missedRow = screen.getByRole('button', { name: 'Tran Van Binh' }).closest('tr')
  expect(achievedRow).toHaveTextContent('1.200 kg')
  expect(achievedRow?.querySelectorAll('td')[3]).toHaveTextContent('60.000 ₫')
  expect(achievedRow).toHaveTextContent('Đạt')
  expect(achievedRow).toHaveTextContent('250.000 ₫')
  expect(missedRow).toHaveTextContent('900 kg')
  expect(missedRow?.querySelectorAll('td')[3]).toHaveTextContent('45.000 ₫')
  expect(missedRow).toHaveTextContent('Chưa đạt')
  expect(missedRow?.querySelectorAll('td')[5]).toHaveTextContent(/^Chưa đạt$/)
  expect(screen.getByText('16.455.000 ₫')).toBeInTheDocument()
})

test('hides the KPI column when the rate effective in the period does not use KPI', async () => {
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const futurePeriod = nextMonthPeriod(date)
  stubBackend({
    'GET /api/company/payroll/settings': reply([
      { id: 4, effectiveFrom: `${period}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85, kpiTargetKg: null, kpiBonusVnd: 0 },
      { id: 5, effectiveFrom: `${futurePeriod}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 100, commissionPercent: 15, handlingFeeVndPerKg: 150, handlingDriverPercent: 85, kpiTargetKg: 1000, kpiBonusVnd: 250_000 },
    ]),
    [`GET /api/company/payroll/periods/${period}`]: reply({
      period,
      status: 'LOCKED',
      drivers: [{ driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 500, kgAmountVnd: 50_000, handlingAmountVnd: 50_000, kpiAchieved: false, kpiAmountVnd: 0, totalSalaryVnd: 8_100_000 }],
    }),
  })

  renderPayroll()
  expect(await screen.findByRole('columnheader', { name: 'Tổng kg' })).toBeInTheDocument()
  expect(screen.queryByRole('columnheader', { name: 'Thưởng KPI' })).not.toBeInTheDocument()
})

function penaltyRoutes(status: 'DRAFT' | 'LOCKED', penaltyVnd: number, penaltyNote: string | null) {
  const date = new Date()
  const period = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const driver = (penalty: number, note: string | null) => ({
    driverId: 21, driverName: 'Nguyen Van An', baseSalaryVnd: 8_000_000, totalKg: 372.5, kgAmountVnd: 27_937,
    handlingAmountVnd: 18_625, kpiAchieved: false, kpiAmountVnd: 0, penaltyVnd: penalty, penaltyNote: note,
    totalSalaryVnd: 8_046_562 - penalty,
  })
  return {
    period,
    routes: {
      'GET /api/company/payroll/settings': reply([{
        id: 4, effectiveFrom: `${period}-01`, baseSalaryVnd: 8_000_000, rateVndPerKg: 500, commissionPercent: 15,
        handlingFeeVndPerKg: 100, handlingDriverPercent: 50, kpiTargetKg: null, kpiBonusVnd: 0, periodStatus: status,
      }]),
      [`GET /api/company/payroll/periods/${period}`]: reply({ period, status, drivers: [driver(penaltyVnd, penaltyNote)] }),
      [`PUT /api/company/payroll/periods/${period}/drivers/21/penalty`]: (call: { body: unknown }) => {
        const body = call.body as { penaltyVnd: number; note: string | null }
        return reply({ period, status, drivers: [driver(body.penaltyVnd, body.note)] })
      },
    },
  }
}

test('manager enters a penalty with its reason for one driver in a draft payroll', async () => {
  const user = userEvent.setup()
  const { period, routes } = penaltyRoutes('DRAFT', 0, null)
  const { calls } = stubBackend(routes)

  renderPayroll()
  await user.click(await screen.findByRole('button', { name: /^Nhập tiền phạt của Nguyen Van An, hiện / }))
  const dialog = await screen.findByRole('dialog', { name: 'Tiền phạt · Nguyen Van An' })
  await user.type(within(dialog).getByLabelText('Tiền phạt'), '50000')
  await user.type(within(dialog).getByLabelText('Lý do phạt'), 'Giao trễ chuyến TRIP-0BDE')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu tiền phạt' }))

  await waitFor(() => expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({ penaltyVnd: 50_000, note: 'Giao trễ chuyến TRIP-0BDE' }))
  expect(calls.find((call) => call.method === 'PUT')?.path).toBe(`/api/company/payroll/periods/${period}/drivers/21/penalty`)
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Tiền phạt · Nguyen Van An' })).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: /^Nhập tiền phạt của Nguyen Van An, hiện 50.000/ })).toHaveTextContent(/50\.000/)
  expect(screen.getByRole('columnheader', { name: 'Tiền phạt' })).toBeInTheDocument()
})

test('penalty form says what to fix and sends nothing without a reason', async () => {
  const user = userEvent.setup()
  const { routes } = penaltyRoutes('DRAFT', 0, null)
  const { calls } = stubBackend(routes)

  renderPayroll()
  await user.click(await screen.findByRole('button', { name: /^Nhập tiền phạt của Nguyen Van An, hiện / }))
  const dialog = await screen.findByRole('dialog', { name: 'Tiền phạt · Nguyen Van An' })
  await user.type(within(dialog).getByLabelText('Tiền phạt'), '50000')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu tiền phạt' }))

  expect(await within(dialog).findByText('Có tiền phạt thì phải ghi lý do phạt.')).toBeInTheDocument()
  await user.clear(within(dialog).getByLabelText('Tiền phạt'))
  await user.type(within(dialog).getByLabelText('Tiền phạt'), '100.5')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu tiền phạt' }))
  expect(await within(dialog).findByText('Tiền phạt phải là số nguyên đồng, không âm.')).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'PUT')).toBe(false)
})

test('a locked payroll shows the penalty but does not let anyone change it', async () => {
  const { routes } = penaltyRoutes('LOCKED', 50_000, 'Giao trễ')
  stubBackend(routes)

  renderPayroll()
  expect(await screen.findByRole('button', { name: 'Nguyen Van An' })).toBeInTheDocument()
  expect(screen.getByRole('columnheader', { name: 'Tiền phạt' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Nhập tiền phạt của Nguyen Van An, hiện / })).not.toBeInTheDocument()
  expect(screen.getByText(/50\.000/)).toBeInTheDocument()
})

test('the rate dialog stays open while saving, so a late rejection is still shown', async () => {
  const user = userEvent.setup()
  const { calls } = stubBackend({
    'GET /api/company/payroll/settings': reply([]),
    'PUT /api/company/payroll/settings': { status: 400, body: { success: false, code: 'PAYROLL_KPI_BONUS_REQUIRED', message: 'invalid KPI bonus' } },
  })
  // Lượt lưu đứng chờ tới khi test mở cổng.
  const answer = globalThis.fetch
  let open = () => {}
  const gate = new Promise<void>((resolve) => { open = resolve })
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
    const response = await answer(input, init)
    if (init.method === 'PUT') await gate
    return response
  })

  renderPayroll()
  await openRateDialog(user)
  await user.type(await screen.findByRole('spinbutton', { name: 'Cước theo khối lượng' }), '100')
  await user.type(screen.getByRole('spinbutton', { name: 'Hoa hồng tài xế trên cước' }), '15')
  await user.type(screen.getByRole('spinbutton', { name: 'Phí bốc dỡ' }), '150')
  await user.type(screen.getByRole('spinbutton', { name: 'Tài xế hưởng phí bốc dỡ' }), '85')
  await user.click(screen.getByRole('button', { name: 'Lưu mức lương' }))
  await waitFor(() => expect(calls.filter((call) => call.method === 'PUT')).toHaveLength(1))

  await user.keyboard('{Escape}')
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  open()
  expect(await screen.findByText('Đã nhập chỉ tiêu KPI thì phải nhập tiền thưởng KPI lớn hơn 0')).toBeInTheDocument()
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})
