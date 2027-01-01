/**
 * Tờ **soạn / xếp / dỡ cả điểm**: một nhãn của điểm giao thì kho soạn hết kiện còn lại của điểm đó, hoặc xếp hết dải kiện cùng điểm
 * đứng đầu hàng chờ, tài xế dỡ hết kiện của điểm đang giao.
 *
 * Máy chủ đối chiếu từng kiện bằng mã của chính kiện đó (`WarehouseLabelVerifier`): CODE = Package Code hệ thống; QR = qrToken hoặc
 * mã vạch. Không gửi mã kiện khách, không gửi ID, không dùng mã vừa quét của kiện khác cho kiện còn lại.
 */

/** Kiện chưa xong của điểm `stop`, giữ nguyên thứ tự `items`. */
export function remainingOfStop<T>(items: readonly T[], stopOf: (item: T) => number | null | undefined, stop: number): T[] {
  return items.filter((item) => stopOf(item) === stop)
}

/**
 * Dải kiện cùng điểm `stop` đứng đầu `pending` (thứ tự xếp). Rỗng khi kiện kế tiếp thuộc điểm khác — chưa tới lượt điểm này.
 */
export function consecutiveOfStop<T>(pending: readonly T[], stopOf: (item: T) => number | null | undefined, stop: number): T[] {
  const result: T[] = []
  for (const item of pending) {
    if (stopOf(item) !== stop) break
    result.push(item)
  }
  return result
}

export type StopLabel = {
  readonly qrToken?: string | null
  readonly barcode?: string | null
  readonly packageCode?: string | null
}

/**
 * Mã gửi lên máy chủ khi đối chiếu hộ một kiện: CODE chỉ nhận Package Code hệ thống; QR nhận qrToken rồi mã vạch.
 */
export function sendCodeOf(label: StopLabel, method: 'QR' | 'CODE'): string | undefined {
  const qr = label.qrToken?.trim() || undefined
  const barcode = label.barcode?.trim() || undefined
  const packageCode = label.packageCode?.trim() || undefined
  return method === 'CODE' ? packageCode : (qr ?? barcode)
}

/**
 * Mã gửi cho một kiện trong lô cả điểm: kiện vừa quét dùng mã người dùng nhập; kiện còn lại dùng mã hệ thống / QR của chính nó.
 */
export function codeForStopPeer(
  peer: StopLabel & { readonly id: string },
  scannedId: string,
  scannedCode: string,
  method: 'QR' | 'CODE',
): string | undefined {
  if (peer.id === scannedId) return scannedCode
  return sendCodeOf(peer, method)
}
