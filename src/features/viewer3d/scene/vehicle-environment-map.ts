import { CubeUVReflectionMapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearSRGBColorSpace, RGBAFormat } from 'three'

/**
 * Ảnh phản chiếu của xe làm sẵn (`src/assets/studio/vehicle-studio.bin`): studio là hằng số nên không chụp lại mỗi lần mở Planner — chụp
 * tại chỗ mất khoảng 0,6 giây trước khung hình đầu, gần hết là chờ dịch bốn shader của `PMREMGenerator`.
 *
 * Từ khung hình đầu vật liệu của xe đã gắn ảnh giữ chỗ **cùng cỡ, cùng kiểu, cùng cách ánh xạ**; ảnh thật về chỉ thay dữ liệu bên trong
 * nên không shader nào phải dịch lại. Không tải được thì giữ ảnh giữ chỗ.
 */

/** Khung CubeUV của `PMREMGenerator` khi mỗi mặt 64 điểm. Chiều cao nằm trong khoá shader của xe. */
export const STUDIO_MAP = { width: 336, height: 256 } as const
const CHANNELS = 4
const TEXEL_COUNT = STUDIO_MAP.width * STUDIO_MAP.height * CHANNELS

/** Đầu tệp: 8 ký tự chữ ký của studio, rồi rộng và cao (uint16), rồi chừa cho tròn 16 byte. Sau đó là các điểm ảnh half float RGBA. */
const HEADER_BYTES = 16
const SIGNATURE_LENGTH = 8

/** Ánh sáng trung bình của ảnh đã chụp (tuyến tính): màu giữ chỗ, để ảnh thật về thì xe không đổi độ sáng. */
const AVERAGE_LIGHT = [0.558, 0.64, 0.654] as const

export type StudioMap = { signature: string; texels: Uint16Array }

export function encodeStudioMap({ signature, texels }: StudioMap): Uint8Array {
  const bytes = new Uint8Array(HEADER_BYTES + texels.byteLength)
  bytes.set(new TextEncoder().encode(signature.slice(0, SIGNATURE_LENGTH)))
  new DataView(bytes.buffer).setUint16(SIGNATURE_LENGTH, STUDIO_MAP.width, true)
  new DataView(bytes.buffer).setUint16(SIGNATURE_LENGTH + 2, STUDIO_MAP.height, true)
  bytes.set(new Uint8Array(texels.buffer, texels.byteOffset, texels.byteLength), HEADER_BYTES)
  return bytes
}

/** Đọc tệp đã giải nén; sai cỡ thì ném, để nơi nạp giữ ảnh giữ chỗ. */
export function decodeStudioMap(bytes: Uint8Array): StudioMap {
  if (bytes.byteLength !== HEADER_BYTES + TEXEL_COUNT * Uint16Array.BYTES_PER_ELEMENT) throw new Error('Tệp ảnh phản chiếu sai cỡ')
  return {
    signature: new TextDecoder().decode(bytes.subarray(0, SIGNATURE_LENGTH)),
    // Chép sang vùng nhớ riêng: `slice` của Buffer (Node) chỉ là khung nhìn trên vùng nhớ cũ
    texels: new Uint16Array(new Uint8Array(bytes.subarray(HEADER_BYTES)).buffer),
  }
}

/** Ảnh giữ chỗ: một màu đều bằng ánh sáng trung bình của studio. */
export function createStudioTexture(): DataTexture {
  const light = [...AVERAGE_LIGHT, 1].map((value) => DataUtils.toHalfFloat(value))
  const texels = Uint16Array.from({ length: TEXEL_COUNT }, (_, index) => light[index % CHANNELS]!)
  const texture = new DataTexture(texels, STUDIO_MAP.width, STUDIO_MAP.height, RGBAFormat, HalfFloatType)
  texture.name = 'vehicle-studio'
  texture.mapping = CubeUVReflectionMapping
  texture.colorSpace = LinearSRGBColorSpace
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

export function fillStudioTexture(texture: DataTexture, texels: Uint16Array) {
  const { data } = texture.image
  if (data instanceof Uint16Array) data.set(texels)
  texture.needsUpdate = true
}

/** Điểm ảnh của studio từ tệp nén gzip ở `url`; `null` khi không tải được, tệp hỏng hoặc trình duyệt không giải nén được. */
export async function loadStudioTexels(url: string, signal: AbortSignal): Promise<Uint16Array | null> {
  try {
    const response = await fetch(url, { signal })
    if (!response.ok || !response.body) return null
    const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    return decodeStudioMap(new Uint8Array(raw)).texels
  } catch {
    return null
  }
}
