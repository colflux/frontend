import { useEffect, useMemo, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useSitios } from '@/hooks/useSitios'
import { useCapasStore, type CapaConfig } from '@/store/useCapasStore'
import { useThemeStore } from '@/store/useThemeStore'
import { formatValor } from '@/utils/formatters'
import type { GasType, ResumenGas, SitioFeature, SitioProperties } from '@/types'

const LIGHT_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
const MAP_STYLE_OVERRIDE = import.meta.env.VITE_MAP_STYLE
const COLOMBIA_CENTER: [number, number] = [-74.297, 4.571]

interface Props {
  onSelectSitio?: (sitio: SitioFeature) => void
}

// Resumen (ResumenGas) de una capa para un sitio puntual, según su
// categoría/sub-filtro -mismo criterio de lectura que usa GeoMap, pero
// repetido por capa en vez de una sola categoría activa-.
function resumenDeCapa(p: SitioProperties, capa: CapaConfig): ResumenGas | null {
  if (capa.categoria === 'flujos') return p.resumen_por_gas?.[capa.subFiltro as GasType] ?? null
  if (capa.categoria === 'biomasa') return p.resumen_biomasa ?? null
  if (capa.categoria === 'cos') return p.resumen_cos ?? null
  if (capa.categoria === 'torre') return p.resumen_torre?.[capa.subFiltro ?? ''] ?? null
  return null
}

// Desplaza un punto en grados, en un pequeño anillo alrededor del centro,
// para separar visualmente los puntos de varias capas en el mismo sitio.
function offsetEnAnillo(center: [number, number], index: number, total: number): [number, number] {
  if (total <= 1) return center
  const radioGrados = 0.00018
  const angulo = (index / total) * 2 * Math.PI
  return [center[0] + radioGrados * Math.cos(angulo), center[1] + radioGrados * Math.sin(angulo)]
}

export function CapasMap({ onSelectSitio }: Props) {
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const onSelectSitioRef = useRef(onSelectSitio)
  useEffect(() => {
    onSelectSitioRef.current = onSelectSitio
  }, [onSelectSitio])

  const { capas } = useCapasStore()
  const capasVisibles = useMemo(() => capas.filter((c) => c.visible), [capas])
  const isDark = useThemeStore((s) => s.theme === 'dark')
  const [basemap, setBasemap] = useState<'map' | 'satellite'>('map')

  const { data: sitios } = useSitios()

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return
    mapRef.current = new maplibregl.Map({
      container: mapContainer.current,
      style: MAP_STYLE_OVERRIDE ?? (isDark ? DARK_STYLE : LIGHT_STYLE),
      center: COLOMBIA_CENTER,
      zoom: 5,
      attributionControl: false,
    })
    mapRef.current.addControl(new maplibregl.NavigationControl(), 'top-right')
    mapRef.current.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
    mapRef.current.addControl(new maplibregl.ScaleControl(), 'bottom-left')
    return () => {
      mapRef.current?.remove()
      mapRef.current = null
    }
    // isDark solo se usa para el estilo inicial -cambios posteriores de
    // tema los maneja el otro efecto, vía setStyle-.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!mapRef.current) return
    if (basemap === 'satellite') {
      mapRef.current.setStyle({
        version: 8,
        sources: {
          satellite: {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            ],
            tileSize: 256,
            attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics',
          },
        },
        layers: [{ id: 'satellite', type: 'raster', source: 'satellite' }],
      })
    } else if (!MAP_STYLE_OVERRIDE) {
      mapRef.current.setStyle(isDark ? DARK_STYLE : LIGHT_STYLE)
    }
  }, [isDark, basemap])

  // Un marcador por cada (sitio, capa visible) con dato -no uno por sitio,
  // porque acá puede haber varias mediciones distintas en el mismo punto-.
  useEffect(() => {
    if (!mapRef.current) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    if (!sitios?.features.length || !capasVisibles.length) return

    sitios.features.forEach((feature) => {
      const p = feature.properties
      const puntos = capasVisibles
        .map((capa) => ({ capa, resumen: resumenDeCapa(p, capa) }))
        .filter((x): x is { capa: CapaConfig; resumen: ResumenGas } => x.resumen != null)

      puntos.forEach(({ capa, resumen }, i) => {
        const [lng, lat] = offsetEnAnillo(feature.geometry.coordinates, i, puntos.length)
        const el = document.createElement('div')
        el.style.cssText = `
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: ${capa.color};
          opacity: ${capa.opacity};
          border: 2px solid #0f172a;
          cursor: pointer;
        `
        const ultima = resumen.ultima_medicion
          ? `${formatValor(resumen.ultima_medicion.valor, resumen.ultima_medicion.unidad)} (${resumen.ultima_medicion.fecha})`
          : 'Sin datos'
        const popup = new maplibregl.Popup({ offset: 14, closeButton: false }).setHTML(`
          <strong style="color:#0f172a">${p.nombre}</strong>
          <br/><span style="color:#374151">${capa.label}</span>
          <br/><span style="color:#374151">Última medición: ${ultima}</span>
          <br/><span style="color:#374151">Total de muestras: ${resumen.total_muestras}</span>
          <br/><button class="ver-detalle-btn" style="margin-top:6px;padding:3px 10px;font-size:12px;font-weight:600;color:#fff;background:#198A77;border:none;border-radius:4px;cursor:pointer;">Ver detalle</button>
        `)
        popup.on('open', () => {
          popup.getElement()
            ?.querySelector('.ver-detalle-btn')
            ?.addEventListener('click', () => onSelectSitioRef.current?.(feature))
        })
        const marker = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).setPopup(popup).addTo(mapRef.current!)
        markersRef.current.push(marker)
      })
    })
  }, [sitios, capasVisibles])

  return (
    <div className="relative w-full h-full">
      <div ref={mapContainer} className="w-full h-full" />
      <div className="absolute top-3 left-3 z-10 flex overflow-hidden rounded-md border border-slate-300 bg-white shadow-sm dark:border-slate-600 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setBasemap('map')}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${
            basemap === 'map'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          Mapa
        </button>
        <button
          type="button"
          onClick={() => setBasemap('satellite')}
          className={`px-3 py-1.5 text-xs font-medium transition-colors ${
            basemap === 'satellite'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          Satélite
        </button>
      </div>
    </div>
  )
}
