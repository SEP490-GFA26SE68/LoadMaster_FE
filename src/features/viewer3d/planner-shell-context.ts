import { createContext, useContext } from 'react'

/** Khung 3D báo cho vỏ màn Planner (`PlannerShell`) rằng shader đã gửi đi dịch. Màn khác không có vỏ này thì không làm gì. */
export const RevealChromeContext = createContext<() => void>(() => {})

export const useRevealChrome = (): (() => void) => useContext(RevealChromeContext)
