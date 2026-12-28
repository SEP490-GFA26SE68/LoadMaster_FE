import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createCustomer, fetchCustomerPage, updateCustomer, type CreateCustomerInput } from '@/features/requirements/backend/customers-api'

export function useCustomerPage(search: string, page: number, size: number) {
  return useQuery({ queryKey: ['customers', 'page', search.trim(), page, size], queryFn: () => fetchCustomerPage(search, page, size), placeholderData: keepPreviousData })
}

export function useSaveCustomer() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: CreateCustomerInput }) => id === undefined ? createCustomer(input) : updateCustomer(id, input),
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: ['customers'] }),
      client.invalidateQueries({ queryKey: ['requirements'] }),
    ]),
  })
}
