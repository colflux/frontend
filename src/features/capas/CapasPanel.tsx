import { useMemo, useState } from 'react'
import { Select } from '@/components/common/Select'
import { useCapasStore } from '@/store/useCapasStore'
import { CATEGORIA_LABELS, GAS_LABELS, TORRE_VARIABLE_GROUPS } from '@/utils/formatters'
import type { CategoriaDato, GasType } from '@/types'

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

// Paleta de colores distintos para que cada capa nueva se distinga de las
// que ya están agregadas -se ofrece como sugerencia, no se fuerza-.
const PALETA = ['#198A77', '#DF5B26', '#57270F', '#739E5B', '#2563eb', '#a21caf', '#F2B91B', '#0891b2']

// Más de 5 capas simultáneas hace ilegible el mapa (puntos superpuestos).
const MAX_CAPAS = 5

export function CapasPanel() {
  const { capas, addCapa, removeCapa, toggleCapa, updateCapa } = useCapasStore()
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [categoria, setCategoria] = useState<CategoriaDato>('flujos')
  const [gas, setGas] = useState<GasType>('CO2')
  const [variable, setVariable] = useState(TORRE_OPTIONS[0]?.value ?? 'co2_flux')
  const [color, setColor] = useState(PALETA[0])

  const siguienteColorSugerido = useMemo(() => {
    const usados = new Set(capas.map((c) => c.color))
    return PALETA.find((c) => !usados.has(c)) ?? PALETA[0]
  }, [capas])

  const handleAgregar = () => {
    if (categoria === 'flujos') {
      addCapa({ categoria, subFiltro: gas, label: `${CATEGORIA_LABELS.flujos} — ${GAS_LABELS[gas]}`, color })
    } else if (categoria === 'torre') {
      const opt = TORRE_OPTIONS.find((o) => o.value === variable)
      addCapa({ categoria, subFiltro: variable, label: opt?.label ?? variable, color })
    } else {
      addCapa({ categoria, label: CATEGORIA_LABELS[categoria], color })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {capas.length === 0 && <p className="text-sm text-fg-muted">Todavía no agregaste ninguna capa.</p>}
        {capas.map((capa) => (
          <div key={capa.id} className="rounded-md border border-border">
            <div
              className="flex items-center gap-2 px-2.5 py-1.5 cursor-pointer"
              onClick={() => setEditandoId(editandoId === capa.id ? null : capa.id)}
            >
              <input
                type="checkbox"
                checked={capa.visible}
                onChange={(e) => {
                  e.stopPropagation()
                  toggleCapa(capa.id)
                }}
                onClick={(e) => e.stopPropagation()}
                className="h-4 w-4 rounded border-border accent-brand-teal shrink-0"
              />
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{ background: capa.color, opacity: capa.opacity }}
              />
              <span className="flex-1 text-sm text-fg truncate">{capa.label}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  removeCapa(capa.id)
                }}
                title="Quitar capa"
                className="text-fg-muted hover:text-red-600 text-sm px-1"
              >
                ×
              </button>
            </div>
            {editandoId === capa.id && (
              <div className="flex flex-col gap-2 border-t border-border px-2.5 py-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-fg-muted font-medium">Color</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {PALETA.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateCapa(capa.id, { color: c })}
                        title={c}
                        className={`h-5 w-5 rounded-full border-2 transition-transform ${
                          capa.color === c ? 'border-fg scale-110' : 'border-transparent'
                        }`}
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-fg-muted font-medium shrink-0">Transparencia</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.1}
                    value={capa.opacity}
                    onChange={(e) => updateCapa(capa.id, { opacity: Number(e.target.value) })}
                    className="w-full accent-brand-teal"
                  />
                  <span className="text-xs text-fg-muted w-9 text-right">{Math.round(capa.opacity * 100)}%</span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-md border border-dashed border-border p-3">
        <p className="text-xs text-fg-muted font-semibold uppercase tracking-wider">Agregar capa</p>
        <Select
          label="Categoría"
          value={categoria}
          options={CATEGORIA_OPTIONS}
          onChange={(v) => setCategoria(v as CategoriaDato)}
        />
        {categoria === 'flujos' && (
          <Select label="Gas" value={gas} options={GAS_OPTIONS} onChange={(v) => setGas(v as GasType)} />
        )}
        {categoria === 'torre' && <Select label="Variable" value={variable} options={TORRE_OPTIONS} onChange={setVariable} />}
        <div className="flex items-center gap-2">
          <span className="text-xs text-fg-muted font-medium">Color</span>
          <div className="flex gap-1.5 flex-wrap">
            {PALETA.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                title={c}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${
                  color === c ? 'border-fg scale-110' : 'border-transparent'
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            handleAgregar()
            setColor(siguienteColorSugerido)
          }}
          disabled={capas.length >= MAX_CAPAS}
          className="rounded-md bg-brand-teal text-white text-sm font-medium py-1.5 hover:bg-brand-teal/90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          + Agregar capa
        </button>
        {capas.length >= MAX_CAPAS && (
          <p className="text-xs text-fg-muted text-center">Máximo {MAX_CAPAS} capas a la vez.</p>
        )}
      </div>
    </div>
  )
}
