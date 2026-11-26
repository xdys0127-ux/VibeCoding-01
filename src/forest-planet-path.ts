import type { Place } from './forest-planet-world'

// Maximum half-width of the posed resident, including the marine travel bubble, in scene units.
export const residentRadius = 0.21

export function groundPoint({ lon, lat }: Place) {
  const c = Math.cos(lat)
  return { x: c * Math.sin(lon), y: Math.sin(lat), z: c * Math.cos(lon) }
}
export function makeSceneryFootprints() {
  const footprints: { x: number; y: number; z: number; limit: number }[] = []
  // Distances use the chord on a unit globe. Include the animal's shoulders and ears.
  function add(p: Place, propRadius: number) {
    footprints.push({ ...groundPoint(p), limit: ((propRadius + residentRadius) / 3) ** 2 })
  }
  function blocked(p: Place) {
    const v = groundPoint(p)
    return footprints.some((o) => (o.x - v.x) ** 2 + (o.y - v.y) ** 2 + (o.z - v.z) ** 2 < o.limit)
  }
  return { add, blocked }
}

export function clearPath(from: Place, to: Place, canStand: (p: Place) => boolean) {
  const dlon = Math.atan2(Math.sin(to.lon - from.lon), Math.cos(to.lon - from.lon))
  const dlat = to.lat - from.lat
  const steps = Math.max(
    1,
    Math.ceil(
      (Math.abs(dlon) * Math.max(Math.cos(from.lat), Math.cos(to.lat)) + Math.abs(dlat)) / 0.035,
    ),
  )
  for (let i = 1; i <= steps; i++)
    if (!canStand({ lon: from.lon + (dlon * i) / steps, lat: from.lat + (dlat * i) / steps }))
      return false
  return true
}
