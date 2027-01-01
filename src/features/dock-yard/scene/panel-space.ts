import type { ElementSize } from './useElementSize'

/** Bảng thông tin: 25 rem và hai lề 1,75 rem; bằng cột chữ của app (`--shell-max`) thì màn rộng hơn bảng dịch vào trong. Khớp `dock-stage.css`. */
const PANEL_PX = 456
const SHELL_MAX_PX = 1680

/** Phần bên phải cảnh bị bảng thông tin che (px). Dưới 1.024 px bảng nằm dưới cảnh nên không che gì. */
export const panelSpace = ({ width, wide }: ElementSize): number => (wide ? PANEL_PX + Math.max(0, (width - SHELL_MAX_PX) / 2) : 0)
