import { useCallback, useState } from 'react'

/** Mất ngữ cảnh WebGL: lớp phủ có câu + nút dựng lại khung; ngữ cảnh tự về cũng dựng lại canvas (three không nạp lại hết bộ đệm). */
export function useCanvasReload() {
  const [contextLost, setContextLost] = useState(false)
  const [canvasKey, setCanvasKey] = useState(0)
  const handleContextLost = useCallback(() => setContextLost(true), [])
  const handleReloadCanvas = useCallback(() => { setContextLost(false); setCanvasKey((key) => key + 1) }, [])
  return { contextLost, canvasKey, handleContextLost, handleReloadCanvas }
}
