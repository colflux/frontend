import { useEffect, useRef } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useSitios } from '@/hooks/useSitios'
import { useThemeStore } from '@/store/useThemeStore'
import { formatValor, TORRE_VARIABLE_RANGES } from '@/utils/formatters'
import { colorForValue, COLOR_LOW, COLOR_MID, COLOR_HIGH, COLOR_NO_DATA } from '@/utils/choropleth'
import { circlePolygon } from '@/utils/geoCircle'
import type { CategoriaDato, GasType, ResumenGas, SitioProperties, SitiosFeatureCollection } from '@/types'

const LIGHT_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
const MAP_STYLE_OVERRIDE = import.meta.env.VITE_MAP_STYLE
const COLOMBIA_CENTER: [number, number] = [-74.297, 4.571]
const COLOMBIA_ZOOM = 5

const FOOTPRINT_SOURCE_ID = 'torre-footprint'
const FOOTPRINT_FILL_LAYER = 'torre-footprint-fill'
const FOOTPRINT_OUTLINE_LAYER = 'torre-footprint-outline'
const FOOTPRINT_VARIABLE = 'footprint_x_90'

export interface MiniMapConfig {
  categoria: CategoriaDato
  subFiltro?: string
  label: string
  color: string
}

interface Props {
  config: MiniMapConfig
  // Cuando este mapa se mueve (pan/zoom), se la pasa a los demás paneles
  // para que todos se sientan como "una sola vista" dividida en cuadrantes.
  onMove?: (center: maplibregl.LngLatLike, zoom: number) => void
  // Vista a aplicar porque otro panel se movió -se ignora si coincide con
  // la vista actual, para no generar un loop infinito de eventos 'move'-.
  syncedView?: { center: maplibregl.LngLatLike; zoom: number } | null
}

function resumenDeConfig(p: SitioProperties, config: MiniMapConfig): ResumenGas | null {
  if (config.categoria === 'flujos') return p.resumen_por_gas?.[config.subFiltro as GasType] ?? null
  if (config.categoria === 'biomasa') return p.resumen_biomasa ?? null
  if (config.categoria === 'cos') return p.resumen_cos ?? null
  if (config.categoria === 'torre') return p.resumen_torre?.[config.subFiltro ?? ''] ?? null
  return null
}

// Círculo de footprint por torre, coloreado por el valor de la variable
// activa del panel -mismo criterio que GeoMap, pero por panel en vez de
// para el mapa principal-. Se re-ejecuta en cada 'style.load' porque
// setStyle() al cambiar de tema borra las fuentes/capas custom.
function syncFootprint(map: maplibregl.Map, config: MiniMapConfig, sitiosData: SitiosFeatureCollection | undefined) {
  const removeFootprint = () => {
    if (map.getLayer(FOOTPRINT_FILL_LAYER)) map.removeLayer(FOOTPRINT_FILL_LAYER)
    if (map.getLayer(FOOTPRINT_OUTLINE_LAYER)) map.removeLayer(FOOTPRINT_OUTLINE_LAYER)
    if (map.getSource(FOOTPRINT_SOURCE_ID)) map.removeSource(FOOTPRINT_SOURCE_ID)
  }
  if (config.categoria !== 'torre' || !sitiosData?.features.length) {
    removeFootprint()
    return
  }
  const variableActiva = config.subFiltro ?? 'co2_flux'
  const circles = sitiosData.features
    .map((f) => {
      const radio = f.properties.resumen_torre?.[FOOTPRINT_VARIABLE]?.ultima_medicion?.valor
      if (radio == null || radio <= 0) return null
      const valor = f.properties.resumen_torre?.[variableActiva]?.ultima_medicion?.valor ?? null
      return circlePolygon(f.geometry.coordinates, radio, { valor })
    })
    .filter((f): f is GeoJSON.Feature<GeoJSON.Polygon> => f != null)
  const data: GeoJSON.FeatureCollection<GeoJSON.Polygon> = { type: 'FeatureCollection', features: circles }
  const [min, max] = TORRE_VARIABLE_RANGES[variableActiva] ?? [0, 0]
  const mid = (min + max) / 2
  const fillColor =
    min >= max
      ? ['case', ['==', ['get', 'valor'], null], COLOR_NO_DATA, COLOR_MID]
      : [
          'case',
          ['==', ['get', 'valor'], null],
          COLOR_NO_DATA,
          ['interpolate', ['linear'], ['get', 'valor'], min, COLOR_LOW, mid, COLOR_MID, max, COLOR_HIGH],
        ]
  if (map.getSource(FOOTPRINT_SOURCE_ID)) {
    ;(map.getSource(FOOTPRINT_SOURCE_ID) as maplibregl.GeoJSONSource).setData(data as never)
    map.setPaintProperty(FOOTPRINT_FILL_LAYER, 'fill-color', fillColor as never)
    return
  }
  map.addSource(FOOTPRINT_SOURCE_ID, { type: 'geojson', data: data as never })
  map.addLayer({
    id: FOOTPRINT_FILL_LAYER,
    type: 'fill',
    source: FOOTPRINT_SOURCE_ID,
    paint: { 'fill-color': fillColor as never, 'fill-opacity': 0.45 },
  })
  map.addLayer({
    id: FOOTPRINT_OUTLINE_LAYER,
    type: 'line',
    source: FOOTPRINT_SOURCE_ID,
    paint: { 'line-color': '#0f172a', 'line-width': 1.5, 'line-dasharray': [2, 1] },
  })
}

export function MiniMap({ config, onMove, syncedView }: Props) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const configRef = useRef(config)
  const onMoveRef = useRef(onMove)
  const sitiosRef = useRef<SitiosFeatureCollection | undefined>(undefined)
  useEffect(() => {
    configRef.current = config
  }, [config])
  useEffect(() => {
    onMoveRef.current = onMove
  }, [onMove])

  const isDark = useThemeStore((s) => s.theme === 'dark')
  const { data: sitios } = useSitios()
  useEffect(() => {
    sitiosRef.current = sitios
  }, [sitios])

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return
    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: MAP_STYLE_OVERRIDE ?? (isDark ? DARK_STYLE : LIGHT_STYLE),
      center: COLOMBIA_CENTER,
      zoom: COLOMBIA_ZOOM,
      attributionControl: false,
    })
    map.addControl(new maplibregl.NavigationControl(), 'top-right')
    map.on('move', () => {
      if (!map.isMoving() && !map.isZooming()) return
      onMoveRef.current?.(map.getCenter(), map.getZoom())
    })
    // setStyle() al cambiar de tema borra la fuente/capas del footprint ->
    // hay que re-agregarlas cada vez que el estilo (re)carga, incluida la
    // carga inicial.
    map.on('style.load', () => syncFootprint(map, configRef.current, sitiosRef.current))
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
    // isDark solo se usa para el estilo inicial -el toggle de tema global no
    // debe recrear estos 4 mapas, ni el sync de vista entre paneles-.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Aplica la vista sincronizada desde otro panel, evitando eco si ya
  // coincide con la posición actual del mapa.
  useEffect(() => {
    if (!mapRef.current || !syncedView) return
    const map = mapRef.current
    const current = map.getCenter()
    const { lng, lat } = maplibregl.LngLat.convert(syncedView.center)
    const mismaPosicion =
      Math.abs(current.lng - lng) < 1e-6 && Math.abs(current.lat - lat) < 1e-6 && Math.abs(map.getZoom() - syncedView.zoom) < 1e-6
    if (mismaPosicion) return
    map.jumpTo({ center: syncedView.center, zoom: syncedView.zoom })
  }, [syncedView])

  useEffect(() => {
    if (!mapRef.current) return
    if (!MAP_STYLE_OVERRIDE) mapRef.current.setStyle(isDark ? DARK_STYLE : LIGHT_STYLE)
  }, [isDark])

  useEffect(() => {
    if (!mapRef.current?.isStyleLoaded()) return
    syncFootprint(mapRef.current, config, sitios)
  }, [sitios, config])

  useEffect(() => {
    if (!mapRef.current) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    if (!sitios?.features.length) return

    const esTorre = config.categoria === 'torre'
    const [rangoMin, rangoMax] = esTorre ? (TORRE_VARIABLE_RANGES[config.subFiltro ?? ''] ?? [0, 0]) : [0, 0]

    sitios.features.forEach((feature) => {
      const resumen = resumenDeConfig(feature.properties, config)
      if (!resumen) return
      const color = esTorre ? colorForValue(resumen.ultima_medicion?.valor ?? null, rangoMin, rangoMax) : config.color
      const el = document.createElement('div')
      el.style.cssText = `
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: ${color};
        border: 2px solid #0f172a;
        cursor: pointer;
      `
      const ultima = resumen.ultima_medicion
        ? `${formatValor(resumen.ultima_medicion.valor, resumen.ultima_medicion.unidad)} (${resumen.ultima_medicion.fecha})`
        : 'Sin datos'
      const popup = new maplibregl.Popup({ offset: 14, closeButton: false }).setHTML(`
        <strong style="color:#0f172a">${feature.properties.nombre}</strong>
        <br/><span style="color:#374151">Última medición: ${ultima}</span>
        <br/><span style="color:#374151">Total de muestras: ${resumen.total_muestras}</span>
      `)
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat(feature.geometry.coordinates)
        .setPopup(popup)
        .addTo(mapRef.current!)
      markersRef.current.push(marker)
    })
  }, [sitios, config])

  const rangoTorre = config.categoria === 'torre' ? TORRE_VARIABLE_RANGES[config.subFiltro ?? ''] : undefined

  return (
    <div className="relative w-full h-full">
      <div ref={mapContainer} className="w-full h-full" />
      <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5 rounded-md bg-white/90 dark:bg-slate-800/90 px-2 py-1 shadow-sm">
        {rangoTorre ? (
          <span
            className="h-2 w-5 rounded-full shrink-0"
            style={{ background: `linear-gradient(to right, ${COLOR_LOW}, ${COLOR_MID}, ${COLOR_HIGH})` }}
          />
        ) : (
          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: config.color }} />
        )}
        <span className="text-xs font-medium text-fg truncate max-w-[180px]">{config.label}</span>
        {rangoTorre && (
          <span className="text-[10px] text-fg-muted whitespace-nowrap">
            ({rangoTorre[0]}–{rangoTorre[1]})
          </span>
        )}
      </div>
    </div>
  )
}
