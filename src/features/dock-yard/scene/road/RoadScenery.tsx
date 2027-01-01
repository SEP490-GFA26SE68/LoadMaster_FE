import { memo, type CSSProperties } from 'react'
import { roadVars } from '../scene-images'
import type { Light } from '../yard/yard-view'
import { HOUSES, layerBottom, layerScale, ROAD_LAYERS, type RoadLayout } from './road-layers'

/** Phong cảnh của một ánh sáng: trời, mặt trời, đồi xa, đồi gần, nhà, ruộng, mặt đường. `useRoadDrive` cho từng lớp trôi. */
export const RoadScenery = memo(function RoadScenery({ light, isShown, layout }: { light: Light; isShown: boolean; layout: RoadLayout }) {
  const layers = ROAD_LAYERS.map((layer) => {
    const scale = layerScale(layer.name, layout)
    const loop = layer.period * layer.density * scale
    const style: CSSProperties = { bottom: layerBottom(layer, layout), height: layer.height * scale, width: `calc(100% + ${loop}px)`, backgroundSize: `${loop}px 100%` }
    return <i key={layer.name} data-road-layer={layer.name} className="road-layer" style={style} />
  })
  const house: CSSProperties = {
    bottom: layerBottom({ name: 'houses', foot: HOUSES.foot }, layout),
    width: HOUSES.length * HOUSES.density * layout.far,
    height: HOUSES.height * layout.far,
  }
  return (
    <div className="road-scenery" data-light={light} data-shown={isShown || undefined} style={roadVars(light)}>
      <i className="road-sky" />
      {light === 'night' ? null : <i className="road-sun" />}
      {layers.slice(0, 2)}
      <i className="road-haze" style={{ bottom: layerBottom({ name: 'hills', foot: 250 }, layout), height: 150 * layout.far }} />
      {HOUSES.at.map((place) => <i key={place} data-road-house={place} className="road-house" style={house} />)}
      {layers.slice(2)}
    </div>
  )
})
