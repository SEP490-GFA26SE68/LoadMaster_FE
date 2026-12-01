import { useQuery } from '@tanstack/react-query'
import { fetchOwnCompany } from './profile-api'

/** Công ty của phiên ở kho mẫu, cho thẻ Công ty của Hồ sơ. Dưới `['companies']` nên lưu Thông tin công ty làm mới luôn thẻ này. */
export function useOwnCompanyQuery() {
  return useQuery({ queryKey: ['companies', 'own'], queryFn: fetchOwnCompany, staleTime: 0 })
}
