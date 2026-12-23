import { readFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { CubeUVReflectionMapping, DataUtils, HalfFloatType, LinearFilter, LinearSRGBColorSpace, RGBAFormat } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { studioSignature } from '../src/features/viewer3d/scene/vehicle-environment'
import {
  createStudioTexture,
  decodeStudioMap,
  encodeStudioMap,
  fillStudioTexture,
  loadStudioTexels,
  STUDIO_MAP,
} from '../src/features/viewer3d/scene/vehicle-environment-map'
import { rootTokens } from '../src/test/css-tokens'

const FILE = new URL('../src/assets/studio/vehicle-studio.bin', import.meta.url)
const tokens = rootTokens(readFileSync(new URL('../src/index.css', import.meta.url), 'utf8'))
const valueOf = (token: string) => tokens.get(token) ?? ''
const TEXELS = STUDIO_MAP.width * STUDIO_MAP.height * 4

/** Trung bình ba kênh màu của những điểm có trong ảnh (phần bỏ trống của khung CubeUV có alpha 0). */
function meanOf(texels: Uint16Array): number[] {
  const sum = [0, 0, 0]
  let count = 0
  for (let at = 0; at < texels.length; at += 4) {
    if (DataUtils.fromHalfFloat(texels[at + 3]!) === 0) continue
    count += 1
    for (let channel = 0; channel < 3; channel += 1) sum[channel]! += DataUtils.fromHalfFloat(texels[at + channel]!)
  }
  return sum.map((value) => value / count)
}

describe('baked studio reflection', () => {
  const baked = () => decodeStudioMap(gunzipSync(readFileSync(FILE)))

  it('was captured from the studio and the token values of today', () => {
    expect(valueOf('--n-0')).toMatch(/^#/)
    expect(baked().signature).toBe(studioSignature(valueOf))
  })

  it('changes its signature with a token value, not only with the geometry', () => {
    const repainted = (token: string) => (token === '--cyan-950' ? '#000000' : valueOf(token))
    expect(studioSignature(repainted)).not.toBe(studioSignature(valueOf))
  })

  it('holds a finite half-float RGBA texel for every pixel, with lights brighter than the walls', () => {
    const { texels } = baked()
    expect(texels).toHaveLength(TEXELS)
    const values = Array.from(texels, DataUtils.fromHalfFloat)
    expect(values.every((value) => Number.isFinite(value) && value >= 0)).toBe(true)
    expect(Math.max(...values.filter((_, index) => index % 4 === 0))).toBeGreaterThan(3)
  })

  it('stays small enough to arrive before the first frame', () => {
    expect(readFileSync(FILE).byteLength).toBeLessThan(110 * 1024)
  })
})

describe('placeholder of the studio reflection', () => {
  it('matches the baked map in everything the shader is compiled for', () => {
    const texture = createStudioTexture()
    expect(texture.image).toMatchObject({ width: STUDIO_MAP.width, height: STUDIO_MAP.height })
    expect(texture).toMatchObject({
      type: HalfFloatType, format: RGBAFormat, mapping: CubeUVReflectionMapping, colorSpace: LinearSRGBColorSpace,
      minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false,
    })
    expect(texture.version).toBeGreaterThan(0)
  })

  it('shows the average light of the studio until the map arrives', () => {
    const mean = meanOf(decodeStudioMap(gunzipSync(readFileSync(FILE))).texels)
    meanOf(createStudioTexture().image.data as Uint16Array).forEach((value, channel) => {
      expect(Math.abs(value - mean[channel]!)).toBeLessThan(0.02)
    })
  })

  it('takes the baked texels into the same texture', () => {
    const texture = createStudioTexture()
    const { version } = texture
    const texels = new Uint16Array(TEXELS).fill(DataUtils.toHalfFloat(0.5))
    fillStudioTexture(texture, texels)
    expect(texture.image).toMatchObject({ width: STUDIO_MAP.width, height: STUDIO_MAP.height })
    expect((texture.image.data as Uint16Array)[0]).toBe(texels[0])
    expect(texture.version).toBeGreaterThan(version)
  })
})

describe('loading the studio reflection', () => {
  afterEach(() => vi.unstubAllGlobals())
  const signal = () => new AbortController().signal
  const file = (texels = new Uint16Array(TEXELS).fill(7)) => gzipSync(encodeStudioMap({ signature: 'abcdef01', texels }))
  const answer = (body: Uint8Array | null, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => new Response(body as BodyInit | null, { status })))

  it('reads the texels out of the compressed file', async () => {
    answer(file())
    expect(await loadStudioTexels('/studio.bin', signal())).toEqual(new Uint16Array(TEXELS).fill(7))
  })

  it.each([
    ['a missing file', () => answer(null, 404)],
    ['a broken file', () => answer(new Uint8Array([1, 2, 3]))],
    ['a map of another size', () => answer(gzipSync(encodeStudioMap({ signature: 'abcdef01', texels: new Uint16Array(8) })))],
    ['no network', () => vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))],
  ])('keeps the placeholder for %s', async (_name, arrange) => {
    arrange()
    expect(await loadStudioTexels('/studio.bin', signal())).toBeNull()
  })
})
