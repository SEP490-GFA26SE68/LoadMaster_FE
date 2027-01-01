import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { physicalPackageCount, previewCargoPackageImport } from './package-import-api'
import { clearPackageFlag, createPackages, fetchLabelsPdf, fetchPackage, fetchPackageHistory, updatePackage, updatePackagesBySourceCode, type CargoPackageInput } from './packages-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['packages']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'packages',
}))

/** Cờ của kiện bản máy chủ: kiện kho bỏ khỏi chuyến mang cờ thiếu / hỏng; điều phối viên gỡ cờ bằng `DELETE /api/packages/{id}/flag`. */
const PACKAGE = {
  id: 5, orderId: null, packageTypeId: null, deliveryRequirementId: null, customerName: null, receivedPackageCount: null, expectedPackageCount: null,
  packageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', actualLength: 60, actualWidth: 40, actualHeight: 30, actualWeightKg: 12.5,
  handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: 'NOT_FOUND', isPinned: false, packageName: null, note: null,
  orientation: null, uprightOnly: null, fragilityLevel: null, stackable: null, maxTopLoadKg: null, maxLayers: null, minSupportRatio: null,
  priority: null, mustLoad: null, packingGroup: null,
}

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('kiện đọc kèm cờ của máy chủ; máy chủ cũ không trả cờ thì kiện không cờ', async () => {
  const { flag: _omitted, ...legacy } = PACKAGE
  stubBackend({
    'GET /api/packages/5': { body: envelope(PACKAGE) },
    'GET /api/packages/6': { body: envelope({ ...legacy, id: 6 }) },
  })
  expect((await fetchPackage('5')).flag).toBe('NOT_FOUND')
  expect((await fetchPackage('6')).flag).toBeNull()
})

test('sửa đồng loại gọi PUT source-group theo mã gốc, không đổi từng mã kiện', async () => {
  const { calls } = stubBackend({
    'PUT /api/packages/source-group': {
      body: envelope({
        sourcePackageCode: 'LB',
        updatedCount: 2,
        skippedCount: 1,
        updated: [{ ...PACKAGE, id: 5, packageCode: 'LB-001', sourcePackageCode: 'LB', sourceGroupSize: 3 }],
      }),
    },
  })
  const result = await updatePackagesBySourceCode('LB', {
    packageCode: 'LB',
    packageName: 'Thùng sữa',
    quantity: 1,
    lengthCm: 40,
    widthCm: 30,
    heightCm: 20,
    weightKg: 8.5,
    handlingClass: 'FRAGILE',
    destination: 'KCN Hoà Khánh',
  })
  expect(calls.map((call) => [`${call.method} ${call.path}`, call.query])).toEqual([
    ['PUT /api/packages/source-group', { sourcePackageCode: 'LB' }],
  ])
  expect(result).toMatchObject({ sourcePackageCode: 'LB', updatedCount: 2, skippedCount: 1 })
  expect(result.updated[0]).toMatchObject({ packageCode: 'LB-001', sourcePackageCode: 'LB', sourceGroupSize: 3 })
})

test('gỡ cờ gọi DELETE …/flag và trả kiện không cờ', async () => {
  const { calls } = stubBackend({ 'DELETE /api/packages/5/flag': { body: envelope({ ...PACKAGE, flag: null }) } })
  const cleared = await clearPackageFlag('5')
  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual(['DELETE /api/packages/5/flag'])
  expect(cleared.flag).toBeNull()
})

test('lịch sử kiện: dòng nhật ký của máy chủ, mới nhất trước, giờ Việt Nam thành ISO', async () => {
  const { calls } = stubBackend({
    'GET /api/packages/5/history': { body: envelope([
      {
        id: 31, actionType: 'PACKAGE_FOUND', entityName: 'CargoPackage', entityId: '5', userId: 7, userName: 'Lê Văn Kho', userRole: 'WAREHOUSE_WORKER',
        companyId: 1, companyName: 'Long Bình', oldValues: null, newValues: { packageId: 5, packageCode: 'LB-0005', flag: 'NOT_FOUND' }, createdAt: '2026-11-12T08:30:00',
      },
      {
        id: 30, actionType: 'STAGING_SHORTAGE_REPORTED', entityName: 'StagingShortage', entityId: '2', userId: null, userName: null, userRole: null,
        companyId: 1, companyName: 'Long Bình', oldValues: null, newValues: { packageId: 5, tripId: 9 }, createdAt: '2026-11-11 17:00:00',
      },
    ]) },
  })
  const history = await fetchPackageHistory('5')
  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual(['GET /api/packages/5/history'])
  expect(history.map((entry) => [entry.actionType, entry.at, entry.actorName, entry.actorRole])).toEqual([
    ['PACKAGE_FOUND', '2026-11-12T01:30:00.000Z', 'Lê Văn Kho', 'warehouse'],
    ['STAGING_SHORTAGE_REPORTED', '2026-11-11T10:00:00.000Z', null, null],
  ])
  expect(history[0]?.after).toEqual({ packageId: 5, packageCode: 'LB-0005', flag: 'NOT_FOUND' })
})

test('PDF nhãn: theo kiện là POST mã số, theo chuyến là GET theo mã chuyến; chuyến chưa có kiện là TRIP_HAS_NO_PACKAGES', async () => {
  const { calls } = stubBackend({
    'POST /api/packages/export/labels': { text: '%PDF-kien' },
    'GET /api/packages/export/labels/trip/TRIP-2026-0914': { text: '%PDF-chuyen' },
    'GET /api/packages/export/labels/trip/TRIP-RONG': { status: 409, body: { success: false, code: 'TRIP_HAS_NO_PACKAGES', message: 'Chuyến chưa có kiện' } },
  })
  expect(await (await fetchLabelsPdf({ packageIds: [5, 6] })).text()).toBe('%PDF-kien')
  expect(await (await fetchLabelsPdf({ tripId: 'TRIP-2026-0914' })).text()).toBe('%PDF-chuyen')
  await expect(fetchLabelsPdf({ tripId: 'TRIP-RONG' })).rejects.toMatchObject({ code: 'TRIP_HAS_NO_PACKAGES' })
  expect(calls.map((call) => [`${call.method} ${call.path}`, call.body])).toEqual([
    ['POST /api/packages/export/labels', { packageIds: [5, 6] }],
    ['GET /api/packages/export/labels/trip/TRIP-2026-0914', undefined],
    ['GET /api/packages/export/labels/trip/TRIP-RONG', undefined],
  ])
})

test('xem trước file: máy chủ trả 400 không mã (file mẫu còn trống) thì báo IMPORT_FILE_REJECTED; mã riêng của máy chủ giữ nguyên', async () => {
  const file = new File(['x'], 'kien.xlsx')
  stubBackend({ 'POST /api/packages/import/preview': { status: 400, body: { success: false, message: 'Bad request' } } })
  await expect(previewCargoPackageImport(file)).rejects.toMatchObject({ code: 'IMPORT_FILE_REJECTED', status: 400 })
  stubBackend({ 'POST /api/packages/import/preview': { status: 400, body: { success: false, code: 'EMPTY_FILE', message: 'File rỗng' } } })
  await expect(previewCargoPackageImport(file)).rejects.toMatchObject({ code: 'EMPTY_FILE' })
})


test('import preview passes the rows of the server through, zero and false included', async () => {
  const row={ rowIndex:2,packageCode:'SYNTHETIC',lengthCm:1,widthCm:1,heightCm:1,weightKg:1,quantity:2,
    destination:'Test',handlingClass:'STANDARD',orientation:'0,2',uprightOnly:false,stackable:true,maxTopLoadKg:0,
    fragilityLevel:0 }
  const data={totalRows:1,validCount:1,validRows:[row],errors:[],warnings:[]}
  const backend=stubBackend({'POST /api/packages/import/preview':{body:envelope(data)}})
  const file=new File(['synthetic'],'test.csv',{type:'text/csv'})
  expect(await previewCargoPackageImport(file)).toEqual(data)
  expect(backend.calls).toHaveLength(1)
  expect(backend.calls[0]?.form?.get('file')).toBe(file)
})
test('physical package count sums quantity and treats missing quantity as 1', () => {
  expect(physicalPackageCount(undefined)).toBe(0)
  expect(physicalPackageCount([])).toBe(0)
  expect(physicalPackageCount([{ rowIndex: 2, packageCode: 'A', lengthCm: 1, widthCm: 1, heightCm: 1, weightKg: 1, handlingClass: 'STANDARD', destination: 'X' }])).toBe(1)
  expect(physicalPackageCount([
    { rowIndex: 2, packageCode: 'A', lengthCm: 1, widthCm: 1, heightCm: 1, weightKg: 1, quantity: 2, handlingClass: 'STANDARD', destination: 'X' },
    { rowIndex: 3, packageCode: 'B', lengthCm: 1, widthCm: 1, heightCm: 1, weightKg: 1, quantity: 1, handlingClass: 'STANDARD', destination: 'X' },
  ])).toBe(3)
})

test('legacy preview response without profile fields remains compatible', async () => {
  const data={totalRows:1,validCount:1,validRows:[{rowIndex:2,packageCode:'OLD',lengthCm:1,widthCm:1,heightCm:1,
    weightKg:1,handlingClass:'STANDARD',destination:'Test'}],errors:[],warnings:[]}
  stubBackend({'POST /api/packages/import/preview':{body:envelope(data)}})
  expect(await previewCargoPackageImport(new File(['synthetic'],'old.xlsx'))).toEqual(data)
})

test('bao bì: đọc giá trị máy chủ trả; trống, giá trị lạ hay máy chủ cũ không trả đều là chưa khai', async () => {
  stubBackend({
    'GET /api/packages/5': { body: envelope({ ...PACKAGE, packagingKind: 'PALLET' }) },
    'GET /api/packages/6': { body: envelope({ ...PACKAGE, id: 6, packagingKind: null }) },
    'GET /api/packages/7': { body: envelope({ ...PACKAGE, id: 7, packagingKind: 'BARREL' }) },
    'GET /api/packages/8': { body: envelope({ ...PACKAGE, id: 8 }) },
  })
  expect((await fetchPackage('5')).packagingKind).toBe('PALLET')
  for (const id of ['6', '7', '8']) expect(await fetchPackage(id)).not.toHaveProperty('packagingKind')
})

test('bao bì chỉ có trong thân gửi khi đã khai: máy chủ cũ nhận đúng thân như trước', async () => {
  const input: CargoPackageInput = { packageCode: 'LB', weightKg: 1, handlingClass: 'STANDARD', destination: 'KCN Hoà Khánh' }
  const { calls } = stubBackend({
    'PUT /api/packages/5': { body: envelope(PACKAGE) },
    'POST /api/packages/batch': { body: envelope([PACKAGE]) },
  })
  await updatePackage('5', input)
  await updatePackage('5', { ...input, packagingKind: 'WOOD_CRATE' })
  await createPackages(input)
  await createPackages({ ...input, packagingKind: 'SOFT_BAG' })
  expect(calls.map((call) => (call.body as { packagingKind?: string }).packagingKind)).toEqual([undefined, 'WOOD_CRATE', undefined, 'SOFT_BAG'])
  expect(calls[0]?.body).not.toHaveProperty('packagingKind')
  expect(calls[2]?.body).not.toHaveProperty('packagingKind')
})
