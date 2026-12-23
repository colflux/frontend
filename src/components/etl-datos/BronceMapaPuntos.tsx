import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { etlService } from '@/services/etl.service'
import { useAuthStore } from '@/store/useAuthStore'
import { useThemeStore } from '@/store/useThemeStore'
import type { PuntoGeograficoBronce } from '@/types'

const LIGHT_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json'
const MAP_STYLE_OVERRIDE = import.meta.env.VITE_MAP_STYLE
const COLOMBIA_CENTER: [number, number] = [-74.297, 4.571]
const COLOMBIA_ZOOM = 5

// Control nativo de MapLibre (se agrupa debajo de +/- del NavigationControl)
// con un ícono de mira para volver a encuadrar el mapa en los puntos
// cargados -usa un ref porque el control se crea una sola vez al montar el
// mapa, antes de que lleguen los puntos de la API.
class CentrarEnDatosControl implements maplibregl.IControl {
  private map?: maplibregl.Map
  private container?: HTMLDivElement
  private obtenerPuntos: () => PuntoGeograficoBronce[] | null

  constructor(obtenerPuntos: () => PuntoGeograficoBronce[] | null) {
    this.obtenerPuntos = obtenerPuntos
  }

  onAdd(map: maplibregl.Map) {
    this.map = map
    this.container = document.createElement('div')
    this.container.className = 'maplibregl-ctrl maplibregl-ctrl-group'
    const button = document.createElement('button')
    button.type = 'button'
    button.title = 'Centrar en los datos'
    button.setAttribute('aria-label', 'Centrar en los datos')
    button.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin:auto"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>'
    button.style.cssText = 'display:flex;align-items:center;justify-content:center'
    button.addEventListener('click', () => {
      const puntos = this.obtenerPuntos()
      if (!this.map || !puntos?.length) return
      const bounds = new maplibregl.LngLatBounds()
      puntos.forEach((p) => bounds.extend([p.lon, p.lat]))
      if (!bounds.isEmpty()) this.map.fitBounds(bounds, { padding: 40, maxZoom: 12, duration: 500 })
    })
    this.container.appendChild(button)
    return this.container
  }

  onRemove() {
    this.container?.parentNode?.removeChild(this.container)
    this.map = undefined
  }
}

interface Props {
  fuenteId: number
  cargaId: number
  // Cambia cuando una hoja/mapeo se actualiza (ver `onCorreccionMasiva` y
  // `handleMapearColumna` en EtlUploadBronce.tsx) -dispara un refetch de los
  // puntos, por si "latitud"/"longitud" recién quedaron mapeadas.
  refrescarToken: number
}

// Mapa compacto sobre la "vista tipo Excel" (ver tasks/inprogress/
// rediseno-carga-flujos-co2-staging-bronce.md en el repo `context`): pinta
// dónde caen geográficamente las unidades de muestreo de la carga que se
// está revisando, ANTES de promoverla -a diferencia de MiniMap.tsx (que lee
// `useSitios`, datos ya promovidos/publicados), este lee directo de bronce
// vía `puntosGeograficosBronce`.
export function BronceMapaPuntos({ fuenteId, cargaId, refrescarToken }: Props) {
  const token = useAuthStore((s) => s.token)
  const isDark = useThemeStore((s) => s.theme === 'dark')
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const [puntos, setPuntos] = useState<PuntoGeograficoBronce[] | null>(null)
  const [advertencia, setAdvertencia] = useState<string | null>(null)
  const puntosRef = useRef<PuntoGeograficoBronce[] | null>(null)
  useEffect(() => {
    puntosRef.current = puntos
  }, [puntos])

  useEffect(() => {
    etlService
      .puntosGeograficosBronce(token ?? '', fuenteId, cargaId)
      .then((res) => {
        setPuntos(res.puntos)
        setAdvertencia(res.advertencia ?? null)
      })
      .catch(() => {
        setPuntos([])
        setAdvertencia('No se pudieron cargar las coordenadas de esta carga.')
      })
  }, [token, fuenteId, cargaId, refrescarToken])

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
    map.addControl(new CentrarEnDatosControl(() => puntosRef.current), 'top-right')
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
    // isDark solo fija el estilo inicial -el toggle de tema global no debe
    // recrear el mapa, ver el efecto de abajo para eso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!mapRef.current) return
    if (!MAP_STYLE_OVERRIDE) mapRef.current.setStyle(isDark ? DARK_STYLE : LIGHT_STYLE)
  }, [isDark])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    if (!puntos?.length) return

    map.resize()
    const bounds = new maplibregl.LngLatBounds()
    puntos.forEach((p) => {
      const el = document.createElement('div')
      el.style.cssText = `
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #198A77;
        border: 2px solid #0f172a;
        cursor: pointer;
      `
      const popup = new maplibregl.Popup({ offset: 14, closeButton: false }).setHTML(`
        <strong style="color:#0f172a">${p.etiqueta}</strong>
        <br/><span style="color:#374151">Fila ${p.fila} · ${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</span>
      `)
      const marker = new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).setPopup(popup).addTo(map)
      markersRef.current.push(marker)
      bounds.extend([p.lon, p.lat])
    })
    if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 40, maxZoom: 12, duration: 0 })
  }, [puntos])

  return (
    <div className="my-5 border border-border rounded-xl bg-panel overflow-hidden">
      <div className="px-3 py-1.5 border-b border-border bg-surface flex items-center justify-between">
        <p className="text-xs font-semibold text-fg">
          Ubicación geográfica de los datos de esta carga
          {puntos && puntos.length > 0 && (
            <span className="font-normal text-fg-muted"> · {puntos.length.toLocaleString()} unidades de muestreo</span>
          )}
        </p>
      </div>
      <div className="relative h-64">
        <div ref={mapContainer} className="w-full h-full" />
        {advertencia && (
          <div className="absolute inset-0 flex items-center justify-center bg-panel/80 text-sm text-fg-muted px-4 text-center">
            {advertencia}
          </div>
        )}
      </div>
    </div>
  )
}
