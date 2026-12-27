import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, afterEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend, type FakeRoutes } from '@/test/fake-backend'
import { TransferList } from './TransferList'
import { VehicleTransferPage } from './VehicleTransferPage'
const auth=vi.hoisted(()=>({user:{id:'7',companyId:'1',role:'warehouse'}}))
vi.mock('@/features/auth/AuthProvider',()=>({useAuthSafe:()=>auth,useAuth:()=>auth}))
vi.mock('@/lib/backend-config',()=>({usesBackend:()=>true,backendConfig:{authSource:'keycloak',apiUrl:'http://be.test',features:new Set(['fleet','warehouse']),keycloak:{url:'',realm:'',clientId:''}}}))
const row={id:1,vehicle_id:1,source_warehouse_id:101,destination_warehouse_id:102,status:'REQUESTED',vehicle_name:'V1',license_plate:'TEST-1',source_name:'A1',destination_name:'A2',reason:'Synthetic',requested_by:11,requested_at:'2030-01-01T00:00:00Z',departed_by:null,departed_at:null,arrived_by:null,arrived_at:null,cancelled_by:null,cancelled_at:null}
const page=(rows:unknown[])=>({...envelope(rows),last:true,totalPages:1})
const base='/api/vehicle-transfers'
const warehouse='/api/warehouse/vehicle-presence/101/transfers'
function routes(extra:FakeRoutes={}):FakeRoutes{return {
 [`GET ${warehouse}`]:{body:page([row])},[`POST ${warehouse}/1/departure`]:{body:envelope({...row,status:'IN_TRANSIT'})},
 [`GET ${base}`]:{body:page([row])},[`GET ${base}/warehouses`]:{body:envelope([{id:101,name:'A1'},{id:102,name:'A2'}])},[`GET ${base}/candidates`]:{body:page([{id:1,name:'V1',license_plate:'TEST-1'}])},[`POST ${base}`]:{body:envelope(row)},...extra}}
function mount(child:React.ReactNode){const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});return render(<QueryClientProvider client={client}><MemoryRouter><I18nProvider>{child}</I18nProvider></MemoryRouter></QueryClientProvider>)}
beforeEach(()=>{auth.user={id:'7',companyId:'1',role:'warehouse'};connectApiAuth(()=>Promise.resolve('synthetic'))})
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})
test('warehouse preview is read only and requires physical confirmation dialog',async()=>{const {calls}=stubBackend(routes());mount(<TransferList warehouse="101"/>);const user=userEvent.setup();await user.click(await screen.findByRole('button',{name:'Xác nhận xe rời kho'}));expect(calls.every(c=>c.method==='GET')).toBe(true);const dialog=screen.getByRole('dialog');expect(within(dialog).getByText(/trực tiếp nhìn thấy/)).toBeInTheDocument();await user.click(within(dialog).getByRole('button',{name:'Xác nhận'}));await screen.findByText(/^Đã ghi nhận/);expect(calls.filter(c=>c.method==='POST')).toHaveLength(1)})
test('ambiguous POST retains exact UUID and path, cannot create second action',async()=>{stubBackend(routes());const fetch=globalThis.fetch;const posts:{path:string,key:string|null,body:unknown}[]=[];vi.stubGlobal('fetch',(url:string,init:RequestInit={})=>{if(init.method==='POST'){posts.push({path:String(url),key:new Headers(init.headers).get('Idempotency-Key'),body:init.body});if(posts.length===1)return Promise.reject(new TypeError('offline'))}return fetch(url,init)});mount(<TransferList warehouse="101"/>);const user=userEvent.setup();await user.click(await screen.findByRole('button',{name:'Xác nhận xe rời kho'}));await user.dblClick(within(screen.getByRole('dialog')).getByRole('button',{name:'Xác nhận'}));expect(posts).toHaveLength(1);expect(await screen.findByRole('button',{name:'Xác nhận xe rời kho'})).toBeDisabled();await user.click(await screen.findByRole('button',{name:'Thử lại cùng thao tác'}));await screen.findByText(/^Đã ghi nhận/);expect(posts).toHaveLength(2);expect(posts[0]).toEqual(posts[1]);expect(posts[0]?.key).toMatch(/^[0-9a-f-]{36}$/)})
test('incoming REQUESTED cannot arrive before departure; worker cannot confirm wrong destination',async()=>{stubBackend(routes({[`GET ${warehouse}`]:{body:page([{...row,source_warehouse_id:102,destination_warehouse_id:101}])}}));mount(<TransferList warehouse="101"/>);await screen.findByText(/TEST-1/);expect(screen.queryByRole('button',{name:'Xác nhận xe đã đến'})).not.toBeInTheDocument();expect(screen.queryByRole('button',{name:'Xác nhận xe rời kho'})).not.toBeInTheDocument()})
test('arrival offered only for in-transit destination; terminal records remain history',async()=>{stubBackend(routes({[`GET ${warehouse}`]:{body:page([{...row,status:'IN_TRANSIT',source_warehouse_id:102,destination_warehouse_id:101},{...row,id:2,status:'COMPLETED'}])}}));mount(<TransferList warehouse="101"/>);expect(await screen.findByRole('button',{name:'Xác nhận xe đã đến'})).toBeEnabled();expect(screen.queryByRole('button',{name:'Xác nhận xe rời kho'})).not.toBeInTheDocument();expect(screen.getAllByText(/Đã đến kho/).length).toBeGreaterThan(0)})
test('server conflict does not fake success and refetches truth',async()=>{const {calls}=stubBackend(routes({[`POST ${warehouse}/1/departure`]:{status:409,body:{success:false,code:'VEHICLE_TRANSFER_CONFLICT'}}}));mount(<TransferList warehouse="101"/>);const user=userEvent.setup();await user.click(await screen.findByRole('button',{name:'Xác nhận xe rời kho'}));await user.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Xác nhận'}));await screen.findByRole('alert');expect(screen.queryByText(/^Đã ghi nhận/)).not.toBeInTheDocument();expect(calls.filter(c=>c.method==='GET').length).toBeGreaterThan(1)})
test('filters go to server and lists include terminal history',async()=>{const {calls}=stubBackend(routes());mount(<TransferList warehouse="101"/>);await screen.findByText(/TEST-1/);await userEvent.setup().selectOptions(screen.getByRole('combobox',{name:'Trạng thái điều chuyển'}),'COMPLETED');await screen.findByText(/TEST-1/);expect(calls.at(-1)?.query).toMatchObject({status:'COMPLETED',page:'0'})})
test('wrong role cannot open transfer management or worker controls',()=>{auth.user.role='driver';const {calls}=stubBackend(routes());mount(<><TransferList warehouse="101"/><VehicleTransferPage/></>);expect(screen.queryByRole('button',{name:'Yêu cầu điều chuyển'})).not.toBeInTheDocument();expect(calls).toHaveLength(0)})
test('company/account change remounts action and cannot replay previous identity key',async()=>{stubBackend(routes({[`POST ${warehouse}/1/departure`]:{status:409,body:{success:false,code:'VEHICLE_TRANSFER_CONFLICT'}}}));const view=mount(<TransferList warehouse="101"/>);const user=userEvent.setup();await user.click(await screen.findByRole('button',{name:'Xác nhận xe rời kho'}));await user.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Xác nhận'}));await screen.findByRole('alert');auth.user={id:'9',companyId:'2',role:'warehouse'};view.rerender(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><MemoryRouter><I18nProvider><TransferList warehouse="101"/></I18nProvider></MemoryRouter></QueryClientProvider>);await screen.findByText(/TEST-1/);expect(screen.queryByRole('button',{name:'Thử lại cùng thao tác'})).not.toBeInTheDocument()})
test('dispatcher creates request with explicit source/destination; never writes presence directly',async()=>{auth.user.role='dispatcher';const {calls}=stubBackend(routes());mount(<VehicleTransferPage/>);const user=userEvent.setup();await within(screen.getByRole('combobox',{name:'Kho nguồn hiện tại'})).findByRole('option',{name:'A1'});await user.selectOptions(screen.getByRole('combobox',{name:'Kho nguồn hiện tại'}),'101');await screen.findByRole('option',{name:'TEST-1 · V1'});await user.selectOptions(screen.getByRole('combobox',{name:'Xe tại kho nguồn'}),'1');await user.selectOptions(screen.getByRole('combobox',{name:'Kho đích'}),'102');await user.type(screen.getByRole('textbox',{name:'Lý do'}),'Synthetic');await user.click(screen.getByRole('button',{name:'Yêu cầu điều chuyển'}));await user.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Xác nhận'}));await screen.findByText(/^Đã ghi nhận/);const posts=calls.filter(c=>c.method==='POST');expect(posts).toHaveLength(1);expect(posts[0]?.body).toEqual({vehicleId:1,sourceWarehouseId:101,destinationWarehouseId:102,reason:'Synthetic'});expect(posts[0]?.path).toBe(base)})
test('rows name the vehicle, route, status and times without raw person ids',async()=>{stubBackend(routes());mount(<TransferList warehouse="101"/>);const row=within((await screen.findByText('TEST-1 · V1')).closest('li') as HTMLElement);expect(row.getByText('A1 → A2')).toBeInTheDocument();expect(row.getByText('Chờ xuất kho')).toBeInTheDocument();expect(row.getByText(/^Yêu cầu \d/)).toBeInTheDocument();expect(row.queryByText(/#\d/)).not.toBeInTheDocument();expect(screen.getByRole('heading',{name:/^Xe chờ xuất kho/})).toBeInTheDocument()})
test('the status filter only shows when there is something to filter, and stays while a filter returns nothing', async () => {
  stubBackend(routes({ [`GET ${warehouse}`]: { body: page([]) } }))
  const view = mount(<TransferList warehouse="101" />)
  await screen.findByText('Không có yêu cầu điều chuyển.')
  expect(screen.queryByRole('combobox', { name: 'Trạng thái điều chuyển' })).not.toBeInTheDocument()
  view.unmount()
  vi.unstubAllGlobals()
  stubBackend(routes())
  mount(<TransferList warehouse="101" />)
  await screen.findByText(/TEST-1/)
  stubBackend(routes({ [`GET ${warehouse}`]: { body: page([]) } }))
  await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Trạng thái điều chuyển' }), 'COMPLETED')
  await screen.findByText('Không có yêu cầu điều chuyển.')
  expect(screen.getByRole('combobox', { name: 'Trạng thái điều chuyển' })).toHaveValue('COMPLETED')
})
test('the request form explains the transfer in three steps and says what is still missing', async () => {
  auth.user.role = 'dispatcher'
  stubBackend(routes())
  mount(<VehicleTransferPage />)
  expect(within(screen.getByRole('list', { name: 'Các bước điều chuyển' })).getAllByRole('listitem')).toHaveLength(3)
  const send = screen.getByRole('button', { name: 'Yêu cầu điều chuyển' })
  expect(send).toBeDisabled()
  expect(send).toHaveAccessibleDescription('Chọn kho nguồn, xe, kho đích và ghi lý do để gửi yêu cầu.')
  await screen.findByText(/TEST-1/)
})
