import { Matrix4, type LightShadow, type Object3D } from 'three'

/** Đèn đang đổ bóng, như three đưa cho lượt bóng. */
export type ShadowCaster = { shadow: Pick<LightShadow, 'matrix'> }

/**
 * Bóng đi theo thân xe khi bản đồ bóng không vẽ lại. Bản đồ được vẽ lúc thân ở tư thế B₀ với ma trận tra bóng M₀; sau đó thân nghiêng
 * tới B₁. Một điểm của thân (toạ độ thân p) lúc này đứng ở B₁·p nhưng độ sâu của nó trong bản đồ là của B₀·p, nên tra bằng
 * M₀·B₀·B₁⁻¹ thì mọi bóng nằm trên thân đứng đúng chỗ — không một lượt vẽ bóng nào. three đọc `light.shadow.matrix` theo tham chiếu ở
 * mỗi lần vẽ và chỉ tính lại nó khi thật sự có lượt bóng.
 */
export function createShadowFollow() {
  const drawnBody = new Matrix4()
  const inverse = new Matrix4()
  const move = new Matrix4()
  let drawn: { caster: ShadowCaster; matrix: Matrix4 }[] = []

  return {
    get ready() { return drawn.length > 0 },

    /** Ngay sau một lượt bóng thật: nhớ tư thế thân và ma trận tra bóng của từng đèn. */
    capture(casters: readonly ShadowCaster[], body: Object3D) {
      drawnBody.copy(body.matrixWorld)
      drawn = casters.map((caster) => ({ caster, matrix: caster.shadow.matrix.clone() }))
    },

    /** Trước mỗi khung không có lượt bóng. */
    apply(body: Object3D) {
      if (drawn.length === 0) return
      move.multiplyMatrices(drawnBody, inverse.copy(body.matrixWorld).invert())
      for (const { caster, matrix } of drawn) caster.shadow.matrix.multiplyMatrices(matrix, move)
    },
  }
}
