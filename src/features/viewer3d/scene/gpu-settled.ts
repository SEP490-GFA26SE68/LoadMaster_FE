/** Card trả lời trong chừng này là đang rảnh; lâu hơn là đang dở một việc dài. */
export const GPU_QUICK_MS = 12
/** Số lần trả lời nhanh liên tiếp: giao diện của trang có thể vẽ làm hai đợt, giữa hai đợt card trả lời một lần rất nhanh. */
export const GPU_QUICK_ROUNDS = 2
const POLL_MS = 4

type FenceContext = Pick<
  WebGL2RenderingContext,
  'fenceSync' | 'flush' | 'getSyncParameter' | 'deleteSync' | 'isContextLost' | 'SYNC_GPU_COMMANDS_COMPLETE' | 'SYNC_STATUS' | 'SIGNALED'
>

/**
 * Chờ card rảnh mà không chặn luồng chính. Lần đầu mở app, card vẽ chính giao diện của trang mất vài trăm mili giây (dịch shader của
 * trình duyệt); khung 3D vẽ vào lúc đó thì lệnh WebGL đầu tiên đứng chờ hết quãng ấy, bàn phím và chuột đứng theo. `alive` là `false` (đã rời màn, đã quá
 * hạn chờ) thì thôi hỏi và không báo gì.
 */
export function whenGpuSettled(gl: FenceContext, alive: () => boolean, onSettled: () => void) {
  let quick = 0

  function ask() {
    if (!alive()) return
    const sync = gl.isContextLost() ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!sync) return onSettled()
    gl.flush()
    const asked = performance.now()

    function poll() {
      const over = !alive()
      if (!over && !gl.isContextLost() && gl.getSyncParameter(sync!, gl.SYNC_STATUS) !== gl.SIGNALED) return void setTimeout(poll, POLL_MS)
      gl.deleteSync(sync)
      if (over) return
      quick = performance.now() - asked <= GPU_QUICK_MS ? quick + 1 : 0
      if (quick >= GPU_QUICK_ROUNDS) onSettled()
      else setTimeout(ask, POLL_MS)
    }
    setTimeout(poll, POLL_MS)
  }

  ask()
}
