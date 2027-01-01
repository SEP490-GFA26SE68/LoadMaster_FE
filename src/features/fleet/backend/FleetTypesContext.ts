import { createContext, useContext } from 'react'
import type { VehicleType } from '@/features/vehicle-types/backend/vehicle-types-api'

/** Loại xe theo mã, cho ô lòng thùng của bảng đội xe: đi qua context để dữ liệu về không dựng lại cột (AGENTS mục 5 "Bảng dữ liệu"). */
export const FleetTypesContext = createContext<ReadonlyMap<string, VehicleType>>(new Map())

export function useFleetType(typeId: string): VehicleType | undefined {
  return useContext(FleetTypesContext).get(typeId)
}
