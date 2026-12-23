import { useState } from 'react'
import maplibregl from 'maplibre-gl'
import { MiniMap, type MiniMapConfig } from '@/components/map/MiniMap'
import { CATEGORIA_LABELS, GAS_LABELS, TORRE_VARIABLE_GROUPS } from '@/utils/formatters'
import type { CategoriaDato, GasType } from '@/types'

const SELECT_CLASS =
  'bg-surface border border-border text-fg text-xs rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-brand-teal'

const CATEGORIA_OPTIONS: { value: CategoriaDato; label: string }[] = [
  { value: 'flujos', label: CATEGORIA_LABELS.flujos },
  { value: 'biomasa', label: CATEGORIA_LABELS.biomasa },
  { value: 'cos', label: CATEGORIA_LABELS.cos },
  { value: 'torre', label: CATEGORIA_LABELS.torre },
]

const GAS_OPTIONS: { value: GasType; label: string; disabled?: boolean }[] = [
  { value: 'CO2', label: GAS_LABELS.CO2 },
  { value: 'CH4', label: GAS_LABELS.CH4 },
  { value: 'N2O', label: GAS_LABELS.N2O, disabled: true },
]

const TORRE_OPTIONS = TORRE_VARIABLE_GROUPS.flatMap((g) => g.opciones.map((o) => ({ value: o.value, label: `${o.icono} ${o.label}` })))

const PALETA = ['#198A77', '#DF5B26', '#2563eb', '#739E5B']

const PANELES_INICIALES: MiniMapConfig[] = [
  { categoria: 'flujos', subFiltro: 'CO2', label: `${CATEGORIA_LABELS.flujos} — ${GAS_LABELS.CO2}`, color: PALETA[0] },
  { categoria: 'flujos', subFiltro: 'CH4', label: `${CATEGORIA_LABELS.flujos} — ${GAS_LABELS.CH4}`, color: PALETA[1] },
  { categoria: 'biomasa', label: CATEGORIA_LABELS.biomasa, color: PALETA[2] },
  { categoria: 'cos', label: CATEGORIA_LABELS.cos, color: PALETA[3] },
]

function PanelSelector({ config, onChange }: { config: MiniMapConfig; onChange: (c: MiniMapConfig) => void }) {
  const color = config.color

  const handleCategoria = (categoria: CategoriaDato) => {
    if (categoria === 'flujos') {
      onChange({ categoria, subFiltro: 'CO2', label: `${CATEGORIA_LABELS.flujos} — ${GAS_LABELS.CO2}`, color })
    } else if (categoria === 'torre') {
      const opt = TORRE_OPTIONS[0]
      onChange({ categoria, subFiltro: opt.value, label: opt.label, color })
    } else {
      onChange({ categoria, label: CATEGORIA_LABELS[categoria], color })
    }
  }

  const handleGas = (gas: GasType) => {
    onChange({ ...config, subFiltro: gas, label: `${CATEGORIA_LABELS.flujos} — ${GAS_LABELS[gas]}` })
  }

  const handleVariable = (variable: string) => {
    const opt = TORRE_OPTIONS.find((o) => o.value === variable)
    onChange({ ...config, subFiltro: variable, label: opt?.label ?? variable })
  }

  return (
    <div className="flex items-center gap-2 px-2 py-1.5 bg-panel border-b border-border">
      <select value={config.categoria} onChange={(e) => handleCategoria(e.target.value as CategoriaDato)} className={SELECT_CLASS}>
        {CATEGORIA_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {config.categoria === 'flujos' && (
        <select value={config.subFiltro ?? 'CO2'} onChange={(e) => handleGas(e.target.value as GasType)} className={SELECT_CLASS}>
          {GAS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
      )}
      {config.categoria === 'torre' && (
        <select value={config.subFiltro ?? TORRE_OPTIONS[0].value} onChange={(e) => handleVariable(e.target.value)} className={SELECT_CLASS}>
          {TORRE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

export function MultiMapa() {
  const [paneles, setPaneles] = useState<MiniMapConfig[]>(PANELES_INICIALES)
  const [syncedView, setSyncedView] = useState<{ center: maplibregl.LngLatLike; zoom: number } | null>(null)

  const handleChange = (index: number, config: MiniMapConfig) => {
    setPaneles((prev) => prev.map((p, i) => (i === index ? config : p)))
  }

  return (
    <div className="flex flex-col h-[calc(100vh-56px)]">
      <div className="px-4 py-2 border-b border-border bg-panel">
        <p className="text-sm text-fg-muted">
          Compará hasta 4 variables al mismo tiempo — mové o hacé zoom en cualquier mapa y los demás se mueven junto con él.
        </p>
      </div>
      <div className="grid grid-cols-2 grid-rows-2 flex-1 gap-0.5 bg-border">
        {paneles.map((config, i) => (
          <div key={i} className="relative flex flex-col bg-surface overflow-hidden">
            <PanelSelector config={config} onChange={(c) => handleChange(i, c)} />
            <div className="relative flex-1">
              <MiniMap config={config} onMove={(center, zoom) => setSyncedView({ center, zoom })} syncedView={syncedView} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
