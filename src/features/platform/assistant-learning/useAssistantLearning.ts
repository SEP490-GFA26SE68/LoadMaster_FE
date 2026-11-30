import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef } from 'react'
import {
  approveKnowledge,
  createKnowledge,
  draftFromWeakSignals,
  fetchEvalCases,
  fetchKnowledgeList,
  fetchLearningSignals,
  rejectKnowledge,
  retireKnowledge,
  tryKnowledge,
  updateKnowledge,
  type KnowledgeFields,
} from './assistant-learning-api'

const SIGNALS_KEY = ['assistant', 'learning', 'signals'] as const
const KNOWLEDGE_KEY = ['assistant', 'learning', 'knowledge'] as const
const DRAFT_KEY = ['assistant', 'learning', 'draft'] as const

/** Số liệu và câu yếu; `staleTime: 0` — khách hỏi Lumo suốt, mở lại màn là đọc lại. */
export function useLearningSignalsQuery() {
  return useQuery({ queryKey: SIGNALS_KEY, queryFn: fetchLearningSignals, staleTime: 0 })
}

/** Mục kiến thức ở cả bốn trạng thái, mỗi trạng thái đọc riêng (tối đa 200 mục mới nhất mỗi trạng thái); màn chia tab ở client. */
export function useKnowledgeQuery() {
  return useQuery({ queryKey: KNOWLEDGE_KEY, queryFn: fetchKnowledgeList, staleTime: 0 })
}

/**
 * Mọi lệnh ghi kiến thức đọc lại danh sách khi xong — **cả khi lỗi**: 409 (mục đã đổi trạng thái hay nội dung) và 404 nghĩa là danh sách trên màn
 * đã cũ, nên màn tải lại rồi người dùng đọc lại.
 */
function useKnowledgeWrite<Args>(mutationFn: (args: Args) => Promise<void>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: KNOWLEDGE_KEY }) })
}

export function useCreateKnowledgeMutation() {
  return useKnowledgeWrite((fields: KnowledgeFields) => createKnowledge(fields))
}

export function useUpdateKnowledgeMutation() {
  return useKnowledgeWrite(({ id, fields, updatedAt }: { id: number; fields: KnowledgeFields; updatedAt: string }) => updateKnowledge(id, fields, updatedAt))
}

export function useApproveKnowledgeMutation() {
  return useKnowledgeWrite(({ id, updatedAt }: { id: number; updatedAt: string }) => approveKnowledge(id, updatedAt))
}

export function useRejectKnowledgeMutation() {
  return useKnowledgeWrite((id: number) => rejectKnowledge(id))
}

export function useRetireKnowledgeMutation() {
  return useKnowledgeWrite((id: number) => retireKnowledge(id))
}

/**
 * Lumo soạn nháp từ câu yếu: mô hình chạy lâu (chờ tới 95 giây), **không tự gửi lại** (`retry` mặc định của lệnh ghi là 0). Soạn xong hay lỗi
 * đều đọc lại danh sách: hết giờ chờ không có nghĩa máy chủ chưa tạo nháp.
 */
export function useDraftMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: DRAFT_KEY,
    mutationFn: draftFromWeakSignals,
    onSettled: () => client.invalidateQueries({ queryKey: KNOWLEDGE_KEY }),
  })
}

/** Có lần soạn nháp đang chạy (ở bất kỳ nơi nào trong app): nút soạn tắt, không có lượt thứ hai. */
export function useIsDrafting(): boolean {
  return useIsMutating({ mutationKey: DRAFT_KEY }) > 0
}

export function useTryKnowledgeMutation() {
  return useMutation({ mutationFn: ({ id, question }: { id: number; question: string }) => tryKnowledge(id, question) })
}

export function useEvalCasesMutation() {
  return useMutation({ mutationFn: fetchEvalCases })
}

/**
 * Chỉ một lần chạy cùng lúc: bấm lần hai khi lần một chưa xong thì bị bỏ. `isPending` của TanStack Query cập nhật sau một nhịp, nên hai lần
 * bấm liền nhau vẫn lọt qua nó — cờ ở đây đặt ngay trong sự kiện bấm. Trả `undefined` khi lần bấm bị bỏ.
 */
export function useSingleFlight() {
  const busy = useRef(false)
  return useCallback(async <T,>(run: () => Promise<T>): Promise<T | undefined> => {
    if (busy.current) return undefined
    busy.current = true
    try {
      return await run()
    } finally {
      busy.current = false
    }
  }, [])
}
