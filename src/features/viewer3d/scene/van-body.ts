import { PLANK_WIDTH, QuadWriter, scale, type ContainerBox, type Face, type Rgb, type ShellGeometry } from './container-structure'

/**
 * Hình học thuần của thân van liền khối quanh lòng thùng (AGENTS mục 7), cùng hệ trục với `container-structure.ts`: x dọc từ vách trước
 * = 0 tới cửa sau = L, y cao từ sàn = 0, z ngang từ vách phải = 0 tới vách trái = W. Không import three.
 *
 * - `vanShell`: sàn, vách trước, hai vách bên và trần trong **một** lưới màu theo đỉnh, mặt đơn pháp tuyến hướng vào trong (trần hướng
 *   xuống) — vách gần camera và trần nhìn từ trên tự biến mất, hàng luôn thấy. Tấm phẳng màu thân; gân và
 *   khung cửa lùa nằm ở mặt ngoài (`van-ribs.ts`), không vẽ lên vách trong vì vạch đó cắt ngang hàng.
 *
 * Khung thân và vỏ ngoài quanh lòng thùng là mặt cong: `vanFrame`, `vanGhost` (`van-ghost.ts`).
 */

export type VanShellColors = { readonly floor: Rgb; readonly wall: Rgb }

export function vanShell({ length: L, width: W, height: H }: ContainerBox, colors: VanShellColors, detail: boolean): ShellGeometry {
  const out = new QuadWriter()
  const floor: Face = { origin: [0, 0, 0], u: [0, 0, 1], v: [1, 0, 0], normal: [0, 1, 0] }
  const front: Face = { origin: [0, 0, 0], u: [0, 0, 1], v: [0, 1, 0], normal: [1, 0, 0] }
  const left: Face = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, 1] }
  const right: Face = { origin: [0, 0, W], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, -1] }
  const ceiling: Face = { origin: [0, H, 0], u: [0, 0, 1], v: [1, 0, 0], normal: [0, -1, 0] }
  if (detail) {
    // Sàn ván phủ thảm: các dải dọc rất gần màu nhau
    for (let z = 0, i = 0; z < W - 1e-6; z += PLANK_WIDTH, i++) {
      out.quad(floor, z, Math.min(W, z + PLANK_WIDTH), 0, L, i % 2 ? scale(colors.floor, 0.96) : colors.floor)
    }
  } else out.quad(floor, 0, W, 0, L, colors.floor)
  out.quad(front, 0, W, 0, H, colors.wall)
  out.quad(left, 0, L, 0, H, colors.wall)
  out.quad(right, 0, L, 0, H, colors.wall)
  out.quad(ceiling, 0, W, 0, L, scale(colors.wall, 0.86))
  return { positions: new Float32Array(out.positions), normals: new Float32Array(out.normals), colors: new Float32Array(out.colors) }
}
