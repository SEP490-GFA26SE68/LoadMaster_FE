/**
 * Hàm → endpoint backend của thẻ "Bằng chứng giao hàng" (Chi tiết chuyến máy chủ): ảnh và chữ ký tài xế ghi ở điểm giao bằng app di động.
 *   fetchDeliveryProofs → GET /api/trips/{id}/proofs
 *   fetchProofImage → GET /api/trips/{id}/proofs/files/{fileId}
 */
import { api, isApiError, type ApiClient } from '@/lib/api-client'
import { isoFromBackend } from '@/lib/backend-time'
import type { TripStatus } from '@/types/trip'

/** Xe đã rời kho thì tài xế mới ghi được bằng chứng; chuyến huỷ giữa đường giữ bằng chứng của các điểm đã tới. */
const PROOF_STATUSES: readonly TripStatus[] = ['IN_TRANSIT', 'DELIVERED', 'CANCELLED']
export const canHaveDeliveryProof = (status: TripStatus): boolean => PROOF_STATUSES.includes(status)

const FILE_KINDS = ['PHOTO', 'SIGNATURE'] as const
export type ProofFileKind = (typeof FILE_KINDS)[number]

export type ProofFile = { readonly id: string; readonly kind: ProofFileKind }

/** Bằng chứng của một điểm giao; nội dung ảnh đọc riêng theo mã file. */
export type DeliveryProof = {
  readonly stopId: string
  readonly stopNumber: number
  readonly stopName: string
  readonly recipientName: string | null
  readonly capturedByName: string | null
  readonly capturedAt: string
  readonly files: readonly ProofFile[]
}

/** `DeliveryProofResponse` của máy chủ; `capturedAt` là `Instant`. */
type DeliveryProofDto = {
  readonly stopId: number
  readonly stopSequence: number
  readonly stopName: string | null
  readonly recipientName: string | null
  readonly capturedByName: string | null
  readonly capturedAt: string
  readonly files: readonly { readonly id: number; readonly kind: string }[] | null
}

const isFileKind = (kind: string): kind is ProofFileKind => (FILE_KINDS as readonly string[]).includes(kind)

function proofOf(dto: DeliveryProofDto): DeliveryProof {
  return {
    stopId: String(dto.stopId),
    stopNumber: dto.stopSequence,
    stopName: dto.stopName?.trim() ?? '',
    recipientName: dto.recipientName?.trim() || null,
    capturedByName: dto.capturedByName?.trim() || null,
    capturedAt: isoFromBackend(dto.capturedAt),
    files: (dto.files ?? []).flatMap(({ id, kind }) => (isFileKind(kind) ? [{ id: String(id), kind }] : [])),
  }
}

const base = (tripId: string) => `/api/trips/${encodeURIComponent(tripId)}/proofs`

/** Bằng chứng của chuyến theo thứ tự điểm giao; máy chủ chưa có phần này (404) thì không có gì. */
// GET /api/trips/{id}/proofs
export async function fetchDeliveryProofs(tripId: string, client: () => ApiClient = api): Promise<DeliveryProof[]> {
  try {
    const rows = await client().get<readonly DeliveryProofDto[] | null>(base(tripId))
    return (rows ?? []).map(proofOf).sort((a, b) => a.stopNumber - b.stopNumber)
  } catch (error) {
    if (isApiError(error) && error.status === 404) return []
    throw error
  }
}

/** Một ảnh, dạng data URL: file đòi token của phiên nên `<img>` không tự tải được. */
// GET /api/trips/{id}/proofs/files/{fileId}
export async function fetchProofImage(tripId: string, fileId: string, client: () => ApiClient = api): Promise<string> {
  return dataUrlOf(await client().download(`${base(tripId)}/files/${encodeURIComponent(fileId)}`))
}

async function dataUrlOf(blob: Blob): Promise<string> {
  let binary = ''
  for (const byte of new Uint8Array(await blob.arrayBuffer())) binary += String.fromCharCode(byte)
  return `data:${blob.type};base64,${btoa(binary)}`
}
