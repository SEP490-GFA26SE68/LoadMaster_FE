import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { RequirementDetailDialog } from './RequirementDetailDialog'
import { fetchRequirementPackagesPage, getDeliveryRequirement } from './requirements-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (name: string) => name === 'trips',
}))
beforeEach(() => { sessionStorage.clear(); connectApiAuth(() => Promise.resolve('synthetic-token')) })
afterEach(() => vi.unstubAllGlobals())

function requirement(id: string, count: number) {
  return { id: Number(id), companyId: 1, customerId: null, customerName: null,
    destination: `Destination ${id}`, destinationLat: null, destinationLng: null,
    deadline: '2099-12-31T17:00:00', priority: 'HIGH', status: 'ASSIGNED', shortDelivered: true,
    totalWeightKg: count === 0 ? 0 : '123.45', expectedPackageCount: count, receivedPackageCount: count, packageIds: Array.from({length:count},(_,i)=>i+1),
    note: null, tripId: 4, tripCode: 'TRIP-4', createdBy: null, createdAt: '2026-12-01T08:00:00' }
}
function page(id: string, index: number, size: number, count: number) {
  const length = Math.max(0, Math.min(size, count-index*size))
  return { success: true, message: 'ok', page: index, size, totalElements: count,
    totalPages: Math.ceil(count/size), last: index+1>=Math.ceil(count/size),
    data: Array.from({length},(_,i)=> {
      const key=index*size+i+1
      return { id:key, orderId:null, packageTypeId:null, deliveryRequirementId:Number(id),
        customerName:null,receivedPackageCount:null,expectedPackageCount:null,packageCode:`PK-${id}-${key}`,
        trackingBarcode:null,qrToken:'synthetic',actualLength:60,actualWidth:40,actualHeight:30,actualWeightKg:key,
        handlingClass:'STANDARD',destination:'Synthetic',status:'PENDING',flag:null,isPinned:false,
        packageName:null,note:null,orientation:null,uprightOnly:null,fragilityLevel:null,stackable:null,
        maxTopLoadKg:null,maxLayers:null,minSupportRatio:null,priority:null,mustLoad:null,packingGroup:null }
    }) }
}
function backend({ count=30, hold=new Set<string>(), failPage=false, failDetail=false } = {}) {
  const calls: {path:string;query:Record<string,string>}[]=[]
  const release=new Map<string,()=>void>()
  vi.stubGlobal('fetch', vi.fn((input: string) => {
    const url=new URL(input);calls.push({path:url.pathname,query:Object.fromEntries(url.searchParams)})
    const id=url.pathname.startsWith('/api/delivery-requirements/') ? url.pathname.split('/').at(-1)! : url.searchParams.get('deliveryRequirementId')!
    const index=Number(url.searchParams.get('page')), size=Number(url.searchParams.get('size'))
    const packages=url.pathname==='/api/packages'
    const detail=url.pathname===`/api/delivery-requirements/${id}`
    const status=(!packages&&!detail)?404:(packages&&failPage)||(detail&&failDetail)?403:200
    const value=status===200?(packages?page(id,index,size,count):{success:true,data:requirement(id,count)}):{success:false,message:'Forbidden'}
    const response=()=>new Response(JSON.stringify(value),{status})
    const key=packages?`${id}:${index}`:`detail:${id}`
    return hold.has(key)?new Promise<Response>(resolve=>release.set(key,()=>resolve(response()))):Promise.resolve(response())
  }))
  return {calls,release}
}
function mount(id: string|null='6') {
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}})
  const onClose=vi.fn()
  const tree=(value:string|null)=><StrictMode><QueryClientProvider client={client}><I18nProvider>
    <LanguageSwitch/><RequirementDetailDialog requirementId={value} onClose={onClose}/>
  </I18nProvider></QueryClientProvider></StrictMode>
  const view=render(tree(id))
  return {...view,client,onClose,show:(value:string|null)=>view.rerender(tree(value))}
}
const table=()=>screen.getByRole('table')
const codes=()=>within(table()).getAllByRole('rowheader').map(x=>x.textContent)

test('30 packages: StrictMode opens with exactly two parallel GETs, 10 rows, total 30, page 1/3; no individual GET',async()=>{
  const api=backend({hold:new Set(['detail:6'])});mount()
  await waitFor(()=>expect(api.calls).toHaveLength(2))
  expect(api.calls.map(x=>x.path).sort()).toEqual(['/api/delivery-requirements/6','/api/packages'])
  expect(api.calls.find(x=>x.path==='/api/packages')?.query).toEqual({deliveryRequirementId:'6',page:'0',size:'10',sortBy:'id',sortDir:'ASC'})
  await act(async()=>api.release.get('detail:6')!())
  expect(await screen.findByText('Trang 1 / 3')).toBeInTheDocument()
  expect(codes()).toHaveLength(10)
  expect(screen.getByText(/30 kiện ·/)).toHaveTextContent('123,45 kg')
  expect(api.calls).toHaveLength(2)
})

test('next/back only load the requested package page; detail and total status stay unchanged',async()=>{
  const api=backend();mount();await screen.findByText('Trang 1 / 3')
  await userEvent.click(screen.getByRole('button',{name:'Trang sau'}))
  await screen.findByText('Trang 2 / 3');expect(codes()[0]).toContain('PK-6-11')
  expect(api.calls).toHaveLength(3)
  expect(screen.getByText(/30 kiện ·/)).toHaveTextContent('123,45 kg')
  expect(api.calls.at(-1)?.query.page).toBe('1')
  await userEvent.click(screen.getByRole('button',{name:'Trang trước'}))
  await screen.findByText('Trang 1 / 3');expect(codes()[0]).toContain('PK-6-1')
  expect(api.calls.filter(x=>x.path==='/api/delivery-requirements/6')).toHaveLength(1)
})

test('locale change does not fetch and query invalidation does refresh both resources',async()=>{
  const api=backend();const view=mount();await screen.findByText('Trang 1 / 3')
  fireEvent.click(screen.getByText('EN'))
  await screen.findByText('Page 1 / 3')
  expect(api.calls).toHaveLength(2)
  expect(screen.getByText(/30 packages ·/)).toHaveTextContent('123.45 kg')
  await act(async()=>{await view.client.invalidateQueries({queryKey:['requirements']})})
  expect(api.calls).toHaveLength(4)
})

test('new requirement and close/reopen reset page to zero',async()=>{
  const api=backend();const view=mount();await screen.findByText('Trang 1 / 3')
  await userEvent.click(screen.getByRole('button',{name:'Trang sau'}));await screen.findByText('Trang 2 / 3')
  view.show('7');await screen.findByText('PK-7-1')
  expect(api.calls.filter(call=>call.path==='/api/packages').at(-1)?.query).toMatchObject({page:'0',size:'10',deliveryRequirementId:'7'})
  view.show(null);expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  view.show('7');await screen.findByText('PK-7-1');expect(screen.getByText('Trang 1 / 3')).toBeInTheDocument()
})

test('rapid page changes ignore late previous-page results; closing pending request is safe',async()=>{
  const api=backend({hold:new Set(['6:1'])});const view=mount();await screen.findByText('Trang 1 / 3')
  await userEvent.click(screen.getByRole('button',{name:'Trang sau'}))
  await waitFor(()=>expect(api.release.has('6:1')).toBe(true))
  await userEvent.click(screen.getByRole('button',{name:'Trang sau'}))
  await screen.findByText('PK-6-21')
  await act(async()=>api.release.get('6:1')!())
  expect(screen.queryByText('PK-6-11')).not.toBeInTheDocument()
  expect(screen.getByText('Trang 3 / 3')).toBeInTheDocument()
  view.show(null);expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test.each([10,20,50])('page-size option %s is available and starts at page zero',async size=>{
  const api=backend();mount();await screen.findByText('Trang 1 / 3')
  await userEvent.click(screen.getByRole('button',{name:'Trang sau'}));await screen.findByText('Trang 2 / 3')
  await userEvent.click(screen.getByRole('combobox'))
  expect(screen.getAllByRole('option').map(x=>x.textContent)).toEqual(['10','20','50'])
  await userEvent.click(screen.getByRole('option',{name:String(size)}))
  if(size!==10){await waitFor(()=>expect(codes()).toHaveLength(Math.min(size,30)));expect(api.calls.at(-1)?.query).toMatchObject({page:'0',size:String(size)})}
})

test('shows creator full name from server, not numeric id', async () => {
  const fetch = vi.fn((input: string) => {
    const url = new URL(input)
  const id = url.pathname.split('/').at(-1)!
  const packages = url.pathname === '/api/packages'
  const body = packages
    ? page(id, 0, 10, 5)
    : { success: true, data: { ...requirement(id, 5), createdBy: 38, createdByName: 'Nguyễn Văn Điều Phối' } }
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))
  })
  vi.stubGlobal('fetch', fetch)
  mount('9')
  expect(await screen.findByText('Nguyễn Văn Điều Phối')).toBeInTheDocument()
  expect(screen.queryByText(/^38$/)).not.toBeInTheDocument()
})

test('empty page shows empty state and zero total without per-package requests',async()=>{
  const api=backend({count:0});mount()
  await screen.findByText('Yêu cầu chưa có kiện hàng.')
  expect(screen.getByText('Trang 1 / 1')).toBeInTheDocument();expect(api.calls).toHaveLength(2)
})

test.each([{failPage:true},{failDetail:true}])('errors remain visible without extra package lookups: %j',async options=>{
  const api=backend(options);mount();await screen.findByRole('alert')
  expect(api.calls).toHaveLength(2);expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

test('malformed pagination metadata is rejected rather than fetching every page',async()=>{
  vi.stubGlobal('fetch',vi.fn(()=>Promise.resolve(new Response(JSON.stringify({...page('6',0,10,30),totalPages:1})))))
  await expect(fetchRequirementPackagesPage('6',0,10)).rejects.toMatchObject({code:'INVALID_PAGE_RESPONSE'})
})


test('closing a pending page and opening another requirement cannot show late old rows',async()=>{
  const api=backend({hold:new Set(['6:0'])});const view=mount()
  await waitFor(()=>expect(api.release.has('6:0')).toBe(true))
  view.show(null);view.show('7');await screen.findByText('PK-7-1')
  await act(async()=>api.release.get('6:0')!())
  expect(screen.queryByText('PK-6-1')).not.toBeInTheDocument()
  expect(screen.getByText('PK-7-1')).toBeInTheDocument()
})


test.each([
  {value: 87.25, expected: 87.25},
  {value: '123.45', expected: 123.45},
  {value: 0, expected: 0},
  {value: null, expected: null},
  {value: undefined, expected: null},
  {value: 'invalid', expected: null},
  {value: -1, expected: null},
])('server aggregate is authoritative, including zero/unknown: $value', async ({value, expected}) => {
  const fetch = vi.fn(() => Promise.resolve(new Response(JSON.stringify({success:true,data:{...requirement('6',30),totalWeightKg:value}}))))
  vi.stubGlobal('fetch', fetch)
  expect((await getDeliveryRequirement('6')).totalKg).toBe(expected)
  expect(fetch).toHaveBeenCalledTimes(1)
})
