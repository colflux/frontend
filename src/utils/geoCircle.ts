// Círculo geográfico aproximado (en metros) alrededor de un punto, sin
// depender de turf.js -solo se usa para el footprint de las torres EC, un
// caso puntual que no justifica la dependencia-.
export function circlePolygon(
  center: [number, number],
  radiusMeters: number,
  properties: GeoJSON.GeoJsonProperties = {},
  points = 64
): GeoJSON.Feature<GeoJSON.Polygon> {
  const [lng, lat] = center
  const earthRadius = 6371000
  const latRad = (lat * Math.PI) / 180
  const coords: [number, number][] = []

  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * 2 * Math.PI
    const dx = radiusMeters * Math.cos(angle)
    const dy = radiusMeters * Math.sin(angle)
    const dLng = ((dx / (earthRadius * Math.cos(latRad))) * 180) / Math.PI
    const dLat = (dy / earthRadius) * (180 / Math.PI)
    coords.push([lng + dLng, lat + dLat])
  }

  return {
    type: 'Feature',
    properties,
    geometry: { type: 'Polygon', coordinates: [coords] },
  }
}
