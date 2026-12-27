import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { DataTable } from '@/components/DataTable'
import { SPEC_CARTON_A } from '@/domain/fixtures/spec-samples'
import { I18nProvider, useFormat, useT } from '@/lib/i18n'
import { createPackageColumns, type PackageRow } from './package-columns'

const BASE: PackageRow = { ...SPEC_CARTON_A, fragilityLevel: 'LOW', keepUpright: true, stackable: false, maxTopLoadKg: 0, errorCount: 0, warningCount: 0, stopName: 'Tây Ninh' }

function Table({ rows }: { rows: PackageRow[] }) {
  return <DataTable data={rows} columns={createPackageColumns(useT(), useFormat(), { withIssues: false })} />
}

test('yêu cầu xếp thông thường là chữ thường, chỉ hàng dễ vỡ mang chip', () => {
  render(<I18nProvider><Table rows={[BASE, { ...BASE, id: 'PKG-B', fragilityLevel: 'HIGH' }]} /></I18nProvider>)

  expect(screen.getByText('Dễ vỡ').className).toMatch(/bg-amber/)
  const plain = screen.getByText('Giữ đứng · Không xếp chồng')
  for (const cell of [plain, screen.getByText('Giữ đứng')]) expect(cell.className).not.toMatch(/bg-|rounded/)
})
