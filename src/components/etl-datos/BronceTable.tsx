import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { CorregirMasivoModal } from './CorregirMasivoModal'
import { DatosTableFilterInput } from './DatosTableFilterInput'
import { MapeoColumnaBronceSelector } from './MapeoColumnaBronceSelector'
import { ENTIDAD_MAP } from '@/utils/catalogoModel'
import type { CamposDestinoResponse, ColumnaMapeadaBronce, EstadoFilaBronce, FilaBronceDatos } from '@/types'

// Vista tipo "Excel" de la capa bronce (ver
// tasks/inprogress/rediseno-carga-flujos-co2-staging-bronce.md en el repo
// `context`): mismo patrón visual que DatosTable.tsx (encabezado por
// modelo, badge de validación, fila de filtro), pero la fuente es
// FilaBronce/CeldaBronce -no el modelo estructurado- y las celdas son
// editables: un archivo se carga completo tal cual viene, sin bloquear por
// errores, y se corrige celda por celda sin perder el resto.

function colorDeModelo(modelo: string | undefined): string {
  if (!modelo) return '#9ca3af'
  return ENTIDAD_MAP[modelo]?.color ?? '#374151'
}

interface Props {
  columnas: string[]
  filas: FilaBronceDatos[]
  erroresPorColumna: Record<string, number>
  advertenciasPorColumna: Record<string, number>
  columnasMapeadas: Record<string, ColumnaMapeadaBronce>
  filtros: Record<string, string>
  onFiltroChange: (columna: string, valor: string) => void
  onEditarCelda: (filaIdx: number, columna: string, valor: string) => void
  guardandoCelda: { filaIdx: number; columna: string } | null
  camposDestino: CamposDestinoResponse | null
  fuenteId: number | null
  cargaId: number | null
  hoja: string
  onMapearColumna: (
    columna: string,
    modeloDestino: string,
    campoDestino: string,
    tipoCobertura: number | null,
    mapeoValores: Record<string, string>
  ) => void
  mapeandoColumna: string | null
  onCorreccionMasiva: () => void
  onRemapearRegex: (
    columna: string,
    modeloDestino: string,
    campoDestino: string,
    columnaOrigen: string,
    regexPatron: string,
    regexPatronesAlternativos?: string[]
  ) => Promise<void>
}

const ESTADO_LABEL: Record<EstadoFilaBronce, string> = {
  pendiente: '… pendiente',
  valido: '✓ válida',
  invalido: '⚠ con errores',
  promovido: '✅ promovida',
}

const ESTADO_CLASE: Record<EstadoFilaBronce, string> = {
  pendiente: 'text-fg-muted',
  valido: 'text-blue-600 dark:text-blue-400',
  invalido: 'text-amber-700 dark:text-amber-400',
  promovido: 'text-brand-teal-dark dark:text-brand-teal-bright',
}

export function BronceTable({
  columnas,
  filas,
  erroresPorColumna,
  advertenciasPorColumna,
  columnasMapeadas,
  filtros,
  onFiltroChange,
  onEditarCelda,
  guardandoCelda,
  camposDestino,
  fuenteId,
  cargaId,
  hoja,
  onMapearColumna,
  mapeandoColumna,
  onCorreccionMasiva,
  onRemapearRegex,
}: Props) {
  const [editando, setEditando] = useState<{ filaIdx: number; columna: string; valor: string } | null>(null)
  const [columnaCorrigiendo, setColumnaCorrigiendo] = useState<string | null>(null)
  const scrollTrackRef = useRef<HTMLDivElement>(null)
  const scrollBottomRef = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState({ width: 0, left: 0 })

  // Scrollbars nativas (::-webkit-scrollbar) dependen de la preferencia de
  // macOS "Mostrar barras de desplazamiento" -si está en "Automáticamente"
  // (overlay, el default), Chrome las oculta salvo durante una interacción
  // activa y el estilo custom no aplica de forma confiable. Por eso la barra
  // de arriba es una barra "falsa" (track + thumb con divs propios,
  // arrastrable con el mouse) en vez de un segundo contenedor con overflow
  // nativo: así siempre es visible, sin depender de la config del SO.
  const recalcularThumb = useCallback(() => {
    const scroll = scrollBottomRef.current
    const track = scrollTrackRef.current
    if (!scroll || !track) return
    const trackWidth = track.clientWidth
    let nuevo = { width: 0, left: 0 }
    if (scroll.scrollWidth > scroll.clientWidth) {
      const width = Math.max((scroll.clientWidth / scroll.scrollWidth) * trackWidth, 24)
      const maxLeft = trackWidth - width
      const left = (scroll.scrollLeft / (scroll.scrollWidth - scroll.clientWidth)) * maxLeft
      nuevo = { width, left }
    }
    setThumb((anterior) =>
      Math.abs(anterior.width - nuevo.width) < 0.5 && Math.abs(anterior.left - nuevo.left) < 0.5 ? anterior : nuevo
    )
  }, [])

  useLayoutEffect(() => {
    recalcularThumb()
  }, [recalcularThumb, columnas, filas])

  useLayoutEffect(() => {
    window.addEventListener('resize', recalcularThumb)
    return () => window.removeEventListener('resize', recalcularThumb)
  }, [recalcularThumb])

  function arrastrarThumb(eInicio: React.MouseEvent) {
    const scroll = scrollBottomRef.current
    const track = scrollTrackRef.current
    if (!scroll || !track) return
    const xInicio = eInicio.clientX
    const scrollLeftInicio = scroll.scrollLeft
    const trackWidth = track.clientWidth
    const maxScroll = scroll.scrollWidth - scroll.clientWidth

    function mover(eMove: MouseEvent) {
      const deltaPx = eMove.clientX - xInicio
      const deltaScroll = (deltaPx / trackWidth) * scroll!.scrollWidth
      scroll!.scrollLeft = Math.min(Math.max(scrollLeftInicio + deltaScroll, 0), maxScroll)
    }
    function soltar() {
      window.removeEventListener('mousemove', mover)
      window.removeEventListener('mouseup', soltar)
    }
    window.addEventListener('mousemove', mover)
    window.addEventListener('mouseup', soltar)
  }

  if (!columnas.length) {
    return (
      <div className="bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 rounded-lg px-4 py-3.5 text-sm my-5">
        No hay columnas para mostrar todavía.
      </div>
    )
  }

  const grupos: { modelo: string | undefined; count: number }[] = []
  columnas.forEach((col) => {
    const modelo = columnasMapeadas[col]?.modelo_destino
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.modelo === modelo) ultimo.count++
    else grupos.push({ modelo, count: 1 })
  })

  function commitEdicion() {
    if (!editando) return
    onEditarCelda(editando.filaIdx, editando.columna, editando.valor)
    setEditando(null)
  }

  return (
    <div className="my-5 border border-border rounded-xl bg-panel">
      <div ref={scrollTrackRef} className="h-2.5 mx-px mt-px bg-surface rounded-full relative">
        {thumb.width > 0 && (
          <div
            onMouseDown={arrastrarThumb}
            className="absolute inset-y-0 rounded-full bg-brand-teal hover:bg-brand-teal-dark cursor-grab active:cursor-grabbing"
            style={{ width: thumb.width, left: thumb.left }}
          />
        )}
      </div>
      <div
        ref={scrollBottomRef}
        className="overflow-x-auto [&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar-track]:bg-surface [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-brand-teal [&::-webkit-scrollbar-thumb:hover]:bg-brand-teal-dark"
        style={{ scrollbarColor: '#198A77 transparent' }}
        onScroll={recalcularThumb}
      >
      <table className="border-collapse text-xs whitespace-nowrap w-full">
        <thead>
          <tr>
            <th className="px-3 py-1.5 bg-surface border-b border-r border-border" />
            {grupos.map((g, i) => (
              <th
                key={i}
                colSpan={g.count}
                className="px-3 py-1.5 text-left text-[11px] font-extrabold uppercase tracking-wide text-white"
                style={{ background: colorDeModelo(g.modelo) }}
              >
                {g.modelo ?? 'Sin mapear'}
              </th>
            ))}
          </tr>
          <tr>
            <th className="px-3 py-1.5 text-left text-xs font-bold text-fg bg-surface border-b border-r border-border">
              Fila / estado
            </th>
            {columnas.map((col) => (
              <th
                key={col}
                title={columnasMapeadas[col] ? `${columnasMapeadas[col].modelo_destino}.${columnasMapeadas[col].campo_destino}` : 'Columna sin mapear todavía'}
                className="px-3 py-1.5 text-left text-xs font-bold text-fg bg-surface border-b border-r border-border"
              >
                {col}
              </th>
            ))}
          </tr>
          <tr>
            <th className="border-b border-r border-border" />
            {columnas.map((col) => {
              const errores = erroresPorColumna[col] || 0
              const advertencias = advertenciasPorColumna[col] || 0
              return (
                <th key={col} className="px-2 py-1 text-left border-b border-r border-border">
                  {errores > 0 ? (
                    <button
                      type="button"
                      onClick={() => setColumnaCorrigiendo(col)}
                      title="Ver y corregir los valores inválidos de esta columna"
                      className="inline-flex items-center gap-1 bg-panel border border-amber-500 rounded-md px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                    >
                      ⚠ Validación
                      <span className="bg-amber-500 text-white rounded-full px-1.5 text-[10px] font-bold">{errores}</span>
                    </button>
                  ) : advertencias > 0 ? (
                    <button
                      type="button"
                      onClick={() => setColumnaCorrigiendo(col)}
                      title="Valores fuera de catálogo ya aceptados (no bloquean la fila) — ver y corregir si hace falta"
                      className="inline-flex items-center gap-1 bg-panel border border-sky-400 rounded-md px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                    >
                      ℹ Revisar
                      <span className="bg-sky-400 text-white rounded-full px-1.5 text-[10px] font-bold">{advertencias}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setColumnaCorrigiendo(col)}
                      title="Ninguna celda de esta columna tiene errores de validación — ver distribución de los datos"
                      className="inline-flex items-center gap-1 bg-panel border border-brand-teal/40 rounded-md px-2 py-1 text-[11px] font-semibold text-brand-teal-dark dark:text-brand-teal-bright hover:bg-brand-teal/10 cursor-pointer"
                    >
                      ✓ Sin errores
                    </button>
                  )}
                </th>
              )
            })}
          </tr>
          {camposDestino && (
            <tr>
              <th className="bg-panel p-1 border-b border-r border-border" />
              {columnas.map((col) => (
                <th key={col} className="bg-panel p-1 border-b border-r border-border align-top">
                  {!columnasMapeadas[col] && (
                    <MapeoColumnaBronceSelector
                      camposDestino={camposDestino}
                      fuenteId={fuenteId}
                      cargaId={cargaId}
                      hoja={hoja}
                      columna={col}
                      mapeando={mapeandoColumna === col}
                      onMapear={(modeloDestino, campoDestino, tipoCobertura, mapeoValores) =>
                        onMapearColumna(col, modeloDestino, campoDestino, tipoCobertura, mapeoValores)
                      }
                    />
                  )}
                </th>
              ))}
            </tr>
          )}
          <tr>
            <th className="bg-panel p-1 border-b border-r border-border" />
            {columnas.map((col) => (
              <th key={col} className="bg-panel p-1 border-b border-r border-border">
                <DatosTableFilterInput clave={col} value={filtros[col] || ''} onChange={onFiltroChange} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.fila_idx} className="even:bg-surface/40 hover:bg-surface">
              <td className={`px-3 py-1.5 border-b border-r border-border font-semibold ${ESTADO_CLASE[fila.estado]}`}>
                #{fila.fila_idx + 2} · {ESTADO_LABEL[fila.estado]}
              </td>
              {columnas.map((col) => {
                const celda = fila.celdas[col]
                const enEdicion = editando?.filaIdx === fila.fila_idx && editando?.columna === col
                const guardando = guardandoCelda?.filaIdx === fila.fila_idx && guardandoCelda?.columna === col
                if (enEdicion) {
                  return (
                    <td key={col} className="px-1 py-1 border-b border-r border-border">
                      <input
                        autoFocus
                        value={editando.valor}
                        onChange={(e) => setEditando({ ...editando, valor: e.target.value })}
                        onBlur={commitEdicion}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdicion()
                          if (e.key === 'Escape') setEditando(null)
                        }}
                        className="w-full border border-brand-teal rounded-md px-1.5 py-1 text-xs bg-panel text-fg focus:outline-none"
                      />
                    </td>
                  )
                }
                return (
                  <td
                    key={col}
                    title={celda?.error || celda?.advertencia || undefined}
                    onClick={() =>
                      fila.estado !== 'promovido' &&
                      setEditando({ filaIdx: fila.fila_idx, columna: col, valor: celda?.valor ?? '' })
                    }
                    className={`px-3 py-1.5 border-b border-r text-fg max-w-[240px] overflow-hidden text-ellipsis cursor-pointer ${
                      celda?.error
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30'
                        : celda?.advertencia
                          ? 'border-sky-400 bg-sky-50 dark:bg-sky-950/20'
                          : 'border-border'
                    } ${guardando ? 'opacity-50' : ''}`}
                  >
                    {celda?.valor ?? ''}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {columnaCorrigiendo && fuenteId && cargaId && (
        <CorregirMasivoModal
          fuenteId={fuenteId}
          cargaId={cargaId}
          hoja={hoja}
          columna={columnaCorrigiendo}
          columnaMapeada={columnasMapeadas[columnaCorrigiendo] ?? null}
          columnasDisponibles={columnas}
          camposDestino={camposDestino}
          onClose={() => setColumnaCorrigiendo(null)}
          onCorregido={onCorreccionMasiva}
          onRemapearRegex={(columnaOrigen, regexPatron, regexPatronesAlternativos) => {
            const mapeada = columnasMapeadas[columnaCorrigiendo]
            if (!mapeada) return Promise.resolve()
            return onRemapearRegex(
              columnaCorrigiendo,
              mapeada.modelo_destino,
              mapeada.campo_destino,
              columnaOrigen,
              regexPatron,
              regexPatronesAlternativos
            )
          }}
        />
      )}
    </div>
  )
}
