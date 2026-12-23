import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { etlService } from '@/services/etl.service'
import { useAuthStore } from '@/store/useAuthStore'
import { useThemeStore } from '@/store/useThemeStore'
import type { CamposDestinoResponse, ColumnaMapeadaBronce, ValorConteo, ValorInvalidoConteo } from '@/types'

interface Props {
  fuenteId: number
  cargaId: number
  hoja: string
  columna: string
  columnaMapeada: ColumnaMapeadaBronce | null
  columnasDisponibles: string[]
  camposDestino: CamposDestinoResponse | null
  onClose: () => void
  onCorregido: () => void
  onRemapearRegex: (columnaOrigen: string, regexPatron: string, regexPatronesAlternativos?: string[]) => Promise<void>
}

// Tipos de campo Django (`CampoDestino.tipo_raw`, ver campo_to_catalogo en
// app/catalogo/generator.py) que se grafican como histograma de rangos en
// vez de barras por valor exacto -un `FloatField` casi nunca repite valores,
// así que agrupar por valor da una gráfica ilegible de una barra por dato.
const TIPOS_NUMERICOS = new Set(['FloatField', 'DecimalField', 'IntegerField', 'PositiveIntegerField', 'PositiveSmallIntegerField', 'SmallIntegerField', 'BigIntegerField'])
const BARRA_COLOR = '#198A77'
const MAX_CATEGORIAS = 12

// Ícono de "aplicando…" para los botones de corrección -ver `corregir`,
// `corregirGrupoMasivo` y `aplicarRegex`-, mientras se espera la respuesta
// del backend (que puede incluir el polling de revalidación completo en el
// caso de la regex, varios segundos).
function Spinner() {
  return (
    <svg className="animate-spin h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  )
}

// Modal de corrección masiva (click en el badge "⚠ Validación N" de
// BronceTable.tsx): en vez de corregir celda por celda, agrupa los valores
// inválidos repetidos de la columna (ej. 20 filas con el mismo "Bogota" sin
// tilde) para corregirlos todos de una sola vez. También permite extraer el
// valor de OTRA columna con una regex (ej. "nombre_unidad_muestreo" viene
// vacío pero el nombre está embebido en "codigo_metadato").
export function CorregirMasivoModal({
  fuenteId,
  cargaId,
  hoja,
  columna,
  columnaMapeada,
  columnasDisponibles,
  camposDestino,
  onClose,
  onCorregido,
  onRemapearRegex,
}: Props) {
  const token = useAuthStore((s) => s.token)
  const isDark = useThemeStore((s) => s.theme === 'dark')
  const [valores, setValores] = useState<ValorInvalidoConteo[] | null>(null)
  const [correcciones, setCorrecciones] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [columnaOrigenRegex, setColumnaOrigenRegex] = useState('')
  const [patronRegex, setPatronRegex] = useState('')
  const [aplicandoRegex, setAplicandoRegex] = useState(false)
  const [distribucion, setDistribucion] = useState<ValorConteo[] | null>(null)
  const [expandido, setExpandido] = useState<Record<string, boolean>>({})
  const [aplicandoGrupo, setAplicandoGrupo] = useState<string | null>(null)
  const [muestrasOrigenRegex, setMuestrasOrigenRegex] = useState<ValorConteo[] | null>(null)
  const [modoAvanzado, setModoAvanzado] = useState(false)
  const [separadorSimple, setSeparadorSimple] = useState('_')
  const [ignorarInicio, setIgnorarInicio] = useState(0)
  const [ignorarFin, setIgnorarFin] = useState(0)
  const [cambiandoEstrategia, setCambiandoEstrategia] = useState(false)

  // Devuelve la cantidad de valores inválidos que quedaron tras recargar -lo
  // usan `corregir`/`corregirGrupoMasivo` para saber si ya no queda nada por
  // corregir en esta columna y cerrar el panel solos (ver `cerrarSiYaNoHayErrores`).
  const cargar = useCallback(() => {
    return etlService
      .valoresInvalidosColumnaBronce(token ?? '', fuenteId, cargaId, hoja, columna)
      .then((res) => {
        setValores(res.valores)
        setError(null)
        return res.valores.length
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'No se pudo cargar los valores inválidos.')
        return null
      })
  }, [token, fuenteId, cargaId, hoja, columna])

  // Da un momento para que se vea el "✓ Ninguna celda..." antes de cerrar
  // solo -cerrar de inmediato se siente como que no pasó nada-.
  const cerrarSiYaNoHayErrores = useCallback(
    (cantidadRestante: number | null) => {
      if (cantidadRestante === 0) setTimeout(onClose, 900)
    },
    [onClose]
  )

  useEffect(() => {
    cargar()
  }, [cargar])

  // Distribución de TODOS los valores de la columna (no solo los inválidos),
  // para la gráfica de abajo -mismo endpoint que alimenta el selector
  // "valor de origen" al mapear por choices (valoresColumnaBronce).
  useEffect(() => {
    etlService
      .valoresColumnaBronce(token ?? '', fuenteId, cargaId, hoja, columna)
      .then((res) => setDistribucion(res.valores))
      .catch(() => setDistribucion([]))
  }, [token, fuenteId, cargaId, hoja, columna])

  // Resincronizar el reset al deseleccionar columna origen sin useEffect
  // -ver react-hooks/set-state-in-effect, mismo patrón que
  // DatosTableFilterInput.tsx-.
  const [ultimaColumnaOrigenRegex, setUltimaColumnaOrigenRegex] = useState(columnaOrigenRegex)
  if (columnaOrigenRegex !== ultimaColumnaOrigenRegex) {
    setUltimaColumnaOrigenRegex(columnaOrigenRegex)
    if (!columnaOrigenRegex) setMuestrasOrigenRegex(null)
  }

  // Muestras de la columna origen elegida para la regex, para previsualizar
  // qué extraería el patrón antes de aplicarlo (ver `previsualizacionRegex`).
  useEffect(() => {
    if (!columnaOrigenRegex) return
    etlService
      .valoresColumnaBronce(token ?? '', fuenteId, cargaId, hoja, columnaOrigenRegex)
      .then((res) => setMuestrasOrigenRegex(res.valores))
      .catch(() => setMuestrasOrigenRegex([]))
  }, [token, fuenteId, cargaId, hoja, columnaOrigenRegex])

  // Patrón "simple" (sin escribir regex): el usuario elige un separador y
  // cuántos segmentos ignorar al principio/final -ej. separador "_", ignorar
  // 3 al inicio y 2 al final en "ECOPETROL_CO2_Bosque Galeria_Campo_rubiales_Degradado_2"
  // deja "Campo_rubiales"-. Funciona aunque el valor capturado tenga el
  // mismo separador adentro, porque los límites son por cantidad fija de
  // segmentos desde cada punta, no por el separador en sí.
  const patronSimple = useMemo(
    () => construirPatronSimple(separadorSimple, ignorarInicio, ignorarFin),
    [separadorSimple, ignorarInicio, ignorarFin]
  )

  // Reglas de fallback definidas por el usuario para los grupos "no
  // coinciden" (uno por cantidad de segmentos, ver previsualizacionRegex):
  // se guardan como string de regex y se mandan junto al patrón principal al
  // aplicar, probados en orden por `_resolver_valor_columna` en el backend.
  const [reglasAlternativas, setReglasAlternativas] = useState<Record<number, string>>({})
  const [ignorarPorGrupo, setIgnorarPorGrupo] = useState<Record<number, { inicio: number; fin: number }>>({})

  const patronEfectivo = modoAvanzado ? patronRegex.trim() : patronSimple

  // Previsualización sobre TODOS los valores distintos de la columna origen
  // (no solo una muestra de 6): separa los que coinciden con el patrón de los
  // que no, y a estos últimos los subagrupa por cantidad de segmentos según
  // el separador elegido -ej. la mayoría de "codigo_metadato" tiene 6
  // segmentos pero un subconjunto tiene 5 o 7 por una convención de nombres
  // distinta (ver caso Turberas/Paramo en carga 395)-. Así el usuario ve de
  // entrada los distintos "casos" en vez de enterarse recién al revalidar.
  const previsualizacionRegex = useMemo(() => {
    if (!muestrasOrigenRegex || !patronEfectivo) return null
    let regex: RegExp
    try {
      regex = new RegExp(patronEfectivo)
    } catch {
      return 'invalida' as const
    }
    const coinciden: { origen: string; total: number; extraido: string }[] = []
    const sinCoincidenciaPorSegmentos = new Map<number, { origen: string; total: number }[]>()
    for (const m of muestrasOrigenRegex) {
      const match = m.valor.match(regex)
      if (match) {
        coinciden.push({ origen: m.valor, total: m.total, extraido: match[1] ?? match[0] })
        continue
      }
      const segmentos = !modoAvanzado && separadorSimple ? m.valor.split(separadorSimple).length : 0
      const lista = sinCoincidenciaPorSegmentos.get(segmentos) ?? []
      lista.push({ origen: m.valor, total: m.total })
      sinCoincidenciaPorSegmentos.set(segmentos, lista)
    }
    const gruposSinCoincidencia = [...sinCoincidenciaPorSegmentos.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([segmentos, valores]) => ({
        segmentos,
        valores,
        totalFilas: valores.reduce((s, v) => s + v.total, 0),
      }))
    return { coinciden, gruposSinCoincidencia }
  }, [muestrasOrigenRegex, patronEfectivo, separadorSimple, modoAvanzado])

  const [casosExpandidos, setCasosExpandidos] = useState<Record<string, boolean>>({})

  const campoInfo = columnaMapeada
    ? camposDestino?.modelos[columnaMapeada.modelo_destino]?.find((c) => c.nombre === columnaMapeada.campo_destino)
    : undefined
  const esNumerico = campoInfo ? TIPOS_NUMERICOS.has(campoInfo.tipo_raw) : false
  const choicesCampo = campoInfo?.choices ?? []

  const gruposValores = clasificarValoresInvalidos(valores, esNumerico)

  // Mientras hay una corrección en curso (de cualquiera de las 3 vías:
  // valor puntual, grupo masivo o regex) se deshabilita TODA la sección de
  // abajo -incluido el panel de regex, aunque no sea el que está
  // aplicando- para que el usuario no dispare una segunda corrección en
  // paralelo sobre la misma columna mientras la primera todavía no terminó.
  const ocupado = guardando !== null || aplicandoGrupo !== null || aplicandoRegex

  // Caso frecuente: "nombre de unidad de muestreo/experimental" viene vacío
  // pero el dato está embebido en "codigo_metadato". Si esa columna existe en
  // el archivo, se preselecciona como sugerencia de origen para la regex en
  // vez de dejar el selector en blanco. El PATRÓN no se autocompleta -el
  // nombre de la unidad puede tener uno o varios segmentos con "_" o espacio
  // antes de otros sufijos (ej. estado de conservación), así que no hay un
  // regex universal: la previsualización (`previsualizacionRegex`) es la
  // que guía al usuario a armar el patrón correcto para su archivo.
  // Sin useEffect -ver react-hooks/set-state-in-effect-: se detecta el
  // cambio de columna comparando contra la última vista y se ajusta el
  // estado directo en el cuerpo del render.
  const claveSugerenciaRegex = `${columna}::${columnaMapeada?.campo_destino ?? ''}`
  const [ultimaClaveSugerenciaRegex, setUltimaClaveSugerenciaRegex] = useState(claveSugerenciaRegex)
  if (claveSugerenciaRegex !== ultimaClaveSugerenciaRegex) {
    setUltimaClaveSugerenciaRegex(claveSugerenciaRegex)
    if (!columnaOrigenRegex && columnaMapeada) {
      const esUnidad = /unidad[_ ]?(muestreo|experimental)/i.test(columnaMapeada.campo_destino) || /unidad[_ ]?(muestreo|experimental)/i.test(columna)
      if (esUnidad && columnasDisponibles.includes('codigo_metadato')) {
        setColumnaOrigenRegex('codigo_metadato')
      }
    }
  }

  const datosGrafica = (() => {
    if (!distribucion || !distribucion.length) return []
    if (esNumerico) return histogramaNumerico(distribucion)
    return distribucion
      .slice(0, MAX_CATEGORIAS)
      .map((v) => ({ etiqueta: v.valor === '' ? '(vacío)' : v.valor, total: v.total }))
  })()

  async function corregir(valorAnterior: string | null, forzarVacio = false) {
    const clave = valorAnterior ?? ''
    const valorNuevo = forzarVacio ? '' : (correcciones[clave] ?? '').trim()
    if (!forzarVacio && !valorNuevo) return
    setGuardando(clave)
    setError(null)
    try {
      await etlService.corregirColumnaBronceMasivo(token ?? '', fuenteId, cargaId, hoja, columna, valorAnterior, valorNuevo)
      onCorregido()
      cerrarSiYaNoHayErrores(await cargar())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo aplicar la corrección.')
    } finally {
      setGuardando(null)
    }
  }

  function toggleGrupo(key: string) {
    setExpandido((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  // Corrección masiva de un grupo entero (ej. todos los valores con coma
  // decimal "77,4" -> "77.4"): en vez de corregir valor por valor, aplica la
  // transformación del grupo a cada valor distinto con una sola acción.
  async function corregirGrupoMasivo(grupo: GrupoValoresInvalidos) {
    setAplicandoGrupo(grupo.key)
    setError(null)
    try {
      for (const v of grupo.valores) {
        if (v.valor == null || !grupo.transformar) continue
        await etlService.corregirColumnaBronceMasivo(token ?? '', fuenteId, cargaId, hoja, columna, v.valor, grupo.transformar(v.valor))
      }
      onCorregido()
      cerrarSiYaNoHayErrores(await cargar())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo aplicar la corrección masiva.')
    } finally {
      setAplicandoGrupo(null)
    }
  }

  // Alterna MapeoColumna.estrategia_invalido entre 'bloquear' (default) y
  // 'aceptar' -ver el campo en app/models/datos.py-: con 'aceptar', un valor
  // fuera de catálogo (ej. "Intacto" para estado_conservacion) deja de
  // bloquear la fila -se promueve con el valor crudo tal cual, marcado como
  // advertencia (no error) para corregir después sin perder el dato ya cargado.
  async function cambiarEstrategiaInvalido(nueva: string) {
    setCambiandoEstrategia(true)
    setError(null)
    try {
      await etlService.cambiarEstrategiaInvalidoColumnaBronce(token ?? '', fuenteId, cargaId, hoja, columna, nueva)
      onCorregido()
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la estrategia de validación.')
    } finally {
      setCambiandoEstrategia(false)
    }
  }

  async function aplicarRegex() {
    if (!columnaOrigenRegex || !patronEfectivo) return
    setAplicandoRegex(true)
    setError(null)
    try {
      await onRemapearRegex(columnaOrigenRegex, patronEfectivo, Object.values(reglasAlternativas))
      // El remapeo cambia de dónde sale el valor de esta columna -la lista
      // de "valores vacíos" que se estaba mostrando ya no aplica-, así que
      // en vez de recargarla en el panel se cierra y se refresca la tabla
      // de atrás (onCorregido ya invalida la query de bronce).
      onCorregido()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo aplicar la regex.')
    } finally {
      setAplicandoRegex(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-[300]" onClick={onClose}>
      <div
        className="bg-panel border-l border-border shadow-2xl absolute inset-y-0 right-0 w-1/2 h-full p-6 flex flex-col gap-4 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-brand-teal">Módulo de validación</p>
            <h3 className="text-base font-bold text-fg mt-0.5">{campoInfo?.verbose_name || columna}</h3>
            {campoInfo?.help_text && <p className="text-sm text-fg-muted mt-0.5">{campoInfo.help_text}</p>}
            <p className="text-xs text-fg-muted mt-1">
              Columna del archivo: <code>{columna}</code>
              {valores && valores.length > 0 && ' — corregí un valor y se aplica a todas las filas que lo tengan.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-muted hover:text-fg text-xl leading-none px-1"
          >
            ×
          </button>
        </div>

        {choicesCampo.length > 0 && columnaMapeada && (
          <div className="flex items-center justify-between gap-3 bg-surface border border-border rounded-md px-3 py-2.5">
            <div>
              <p className="text-xs font-semibold text-fg">Valores fuera de catálogo</p>
              <p className="text-[11px] text-fg-muted mt-0.5">
                {columnaMapeada.estrategia_invalido === 'aceptar'
                  ? 'Se aceptan tal cual vienen del archivo — no bloquean la fila, quedan marcadas para revisar.'
                  : 'Bloquean la fila hasta corregirlas (comportamiento por defecto).'}
              </p>
            </div>
            <button
              type="button"
              disabled={cambiandoEstrategia}
              onClick={() =>
                cambiarEstrategiaInvalido(columnaMapeada.estrategia_invalido === 'aceptar' ? 'bloquear' : 'aceptar')
              }
              className="shrink-0 bg-panel border border-border hover:text-fg text-fg-muted disabled:opacity-50 text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap"
            >
              {cambiandoEstrategia
                ? 'Aplicando…'
                : columnaMapeada.estrategia_invalido === 'aceptar'
                  ? 'Volver a bloquear'
                  : 'Aceptar sin bloquear'}
            </button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-500 rounded-md px-3 py-2 text-sm text-red-700 dark:text-red-400">
            {error}
          </div>
        )}

        <fieldset
          disabled={ocupado}
          className="overflow-y-auto flex flex-col gap-2.5 min-w-0 border-0 p-0 m-0 disabled:opacity-60"
        >
          {valores === null ? (
            <p className="text-sm text-fg-muted">Cargando…</p>
          ) : valores.length === 0 ? (
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-teal-dark dark:text-brand-teal-bright">
              ✓ Ninguna celda de esta columna tiene errores de validación.
            </p>
          ) : (
            gruposValores.map((grupo) => {
              const totalFilas = grupo.valores.reduce((s, v) => s + v.total, 0)
              const abierto = !!expandido[grupo.key]
              return (
                <div key={grupo.key} className="border border-emerald-500 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleGrupo(grupo.key)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 bg-emerald-50 dark:bg-emerald-950/30 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`text-fg-muted text-xs transition-transform ${abierto ? 'rotate-90' : ''}`}>▶</span>
                      <span className="text-sm font-semibold text-fg truncate">{grupo.titulo}</span>
                      <span className="text-xs text-fg-muted whitespace-nowrap">
                        ({grupo.valores.length} {grupo.valores.length === 1 ? 'valor' : 'valores'})
                      </span>
                    </div>
                    <span className="bg-emerald-500 text-white rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap">
                      {totalFilas} {totalFilas === 1 ? 'fila' : 'filas'}
                    </span>
                  </button>

                  {abierto && (
                    <div className="p-3 flex flex-col gap-2.5 border-t border-emerald-500 bg-panel">
                      {grupo.transformar && (
                        <div className="flex items-center justify-between gap-2 bg-brand-teal/10 border border-brand-teal/30 rounded-md p-2.5">
                          <p className="text-xs text-fg-muted">{grupo.descripcionAccionMasiva}</p>
                          <button
                            type="button"
                            onClick={() => corregirGrupoMasivo(grupo)}
                            disabled={aplicandoGrupo === grupo.key}
                            className="inline-flex items-center gap-1.5 bg-brand-teal hover:bg-brand-teal-dark disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap"
                          >
                            {aplicandoGrupo === grupo.key ? (
                              <>
                                <Spinner /> Aplicando…
                              </>
                            ) : (
                              grupo.textoAccionMasiva
                            )}
                          </button>
                        </div>
                      )}

                      {grupo.valores.map((v) => {
                        const clave = v.valor ?? ''
                        return (
                          <div
                            key={clave}
                            className={`border rounded-lg p-3 flex flex-col gap-2 bg-surface ${
                              v.bloqueante === false ? 'border-sky-400' : 'border-border'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-sm">
                              <span className="font-semibold text-fg">
                                {v.valor === null || v.valor === '' ? <em className="text-fg-muted">(vacío)</em> : v.valor}
                              </span>
                              <span
                                className={`text-white rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                                  v.bloqueante === false ? 'bg-sky-400' : 'bg-emerald-500'
                                }`}
                              >
                                {v.total} {v.total === 1 ? 'fila' : 'filas'}
                              </span>
                            </div>
                            {v.bloqueante === false && (
                              <p className="text-xs text-sky-700 dark:text-sky-400">
                                ℹ Aceptado — no bloquea la fila, pero se puede corregir igual.
                              </p>
                            )}
                            {v.mensaje && <p className="text-xs text-emerald-700 dark:text-emerald-400">{v.mensaje}</p>}
                            {v.sugerencia && (
                              <button
                                type="button"
                                onClick={() => setCorrecciones((prev) => ({ ...prev, [clave]: v.sugerencia ?? '' }))}
                                className="self-start bg-brand-teal/10 hover:bg-brand-teal/20 text-brand-teal-dark text-xs font-semibold px-2 py-1 rounded-md transition-colors"
                              >
                                💡 Usar sugerencia: "{v.sugerencia}"
                              </button>
                            )}
                            <div className="flex items-center gap-2">
                              {choicesCampo.length > 0 ? (
                                <select
                                  value={correcciones[clave] ?? ''}
                                  onChange={(e) => setCorrecciones((prev) => ({ ...prev, [clave]: e.target.value }))}
                                  className="flex-1 border border-brand-teal rounded-md px-2.5 py-1.5 text-sm bg-panel text-fg focus:outline-none"
                                >
                                  <option value="" disabled>
                                    Elegí el valor correcto…
                                  </option>
                                  {choicesCampo.map((c) => (
                                    <option key={c.valor} value={c.valor}>
                                      {c.etiqueta}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  value={correcciones[clave] ?? ''}
                                  onChange={(e) => setCorrecciones((prev) => ({ ...prev, [clave]: e.target.value }))}
                                  onKeyDown={(e) => e.key === 'Enter' && corregir(v.valor)}
                                  placeholder="Valor correcto…"
                                  className="flex-1 border border-brand-teal rounded-md px-2.5 py-1.5 text-sm bg-panel text-fg focus:outline-none"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => corregir(v.valor)}
                                disabled={guardando === clave || !(correcciones[clave] ?? '').trim()}
                                className="inline-flex items-center gap-1.5 bg-brand-teal hover:bg-brand-teal-dark disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap"
                              >
                                {guardando === clave ? (
                                  <>
                                    <Spinner /> Aplicando…
                                  </>
                                ) : (
                                  `Corregir ${v.total === 1 ? 'fila' : 'todas'}`
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => corregir(v.valor, true)}
                                disabled={guardando === clave}
                                title="Dejar las celdas de este valor vacías en vez de corregirlas con un dato"
                                className="bg-surface border border-border hover:text-fg text-fg-muted disabled:opacity-50 text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap"
                              >
                                Dejar vacío (null)
                              </button>
                            </div>
                          </div>
                        )
                      })}

                      {columnaMapeada && grupo.valores.every((v) => v.valor === null || v.valor === '') && (
                        <div className="border border-border rounded-lg p-3 flex flex-col gap-2 bg-surface">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-fg">O extraé el valor de otra columna</p>
                            <div className="flex gap-1 text-[11px] font-semibold shrink-0">
                              <button
                                type="button"
                                onClick={() => setModoAvanzado(false)}
                                className={`px-2 py-1 rounded-md transition-colors ${!modoAvanzado ? 'bg-brand-teal text-white' : 'bg-panel border border-border text-fg-muted'}`}
                              >
                                Simple
                              </button>
                              <button
                                type="button"
                                onClick={() => setModoAvanzado(true)}
                                className={`px-2 py-1 rounded-md transition-colors ${modoAvanzado ? 'bg-brand-teal text-white' : 'bg-panel border border-border text-fg-muted'}`}
                              >
                                Avanzado (regex)
                              </button>
                            </div>
                          </div>
                          <p className="text-xs text-fg-muted">
                            Útil cuando el dato viene vacío pero el valor correcto está embebido en otra columna (ej.
                            el nombre de la unidad de muestreo dentro de "codigo_metadato"). Reemplaza el mapeo
                            directo de "{columna}" por uno que calcula el valor desde la columna elegida.
                          </p>
                          {columnaOrigenRegex === 'codigo_metadato' && (
                            <p className="text-xs text-brand-teal-dark dark:text-brand-teal-bright">
                              💡 Sugerencia: el nombre de la unidad suele venir embebido en "codigo_metadato".
                            </p>
                          )}

                          <select
                            value={columnaOrigenRegex}
                            onChange={(e) => setColumnaOrigenRegex(e.target.value)}
                            disabled={aplicandoRegex}
                            className="self-start bg-panel border border-border text-fg text-sm rounded-md px-2 py-1.5 focus:outline-none"
                          >
                            <option value="">— columna origen —</option>
                            {columnasDisponibles
                              .filter((c) => c !== columna)
                              .map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                          </select>

                          {modoAvanzado ? (
                            <div className="flex items-center gap-2">
                              <input
                                value={patronRegex}
                                onChange={(e) => setPatronRegex(e.target.value)}
                                placeholder="ej. _([A-Za-z]+)_\d+$"
                                disabled={aplicandoRegex}
                                className="flex-1 border border-border rounded-md px-2.5 py-1.5 text-sm bg-panel text-fg font-mono focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={aplicarRegex}
                                disabled={aplicandoRegex || !columnaOrigenRegex || !patronEfectivo}
                                className="inline-flex items-center gap-1.5 bg-brand-teal hover:bg-brand-teal-dark disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap"
                              >
                                {aplicandoRegex ? (
                                  <>
                                    <Spinner /> Aplicando…
                                  </>
                                ) : (
                                  'Aplicar y revalidar'
                                )}
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-end gap-3 flex-wrap">
                              <label className="flex flex-col gap-1 text-xs text-fg-muted">
                                Separador
                                <input
                                  value={separadorSimple}
                                  onChange={(e) => setSeparadorSimple(e.target.value.slice(0, 1))}
                                  maxLength={1}
                                  disabled={aplicandoRegex}
                                  className="w-14 border border-border rounded-md px-2 py-1.5 text-sm bg-panel text-fg text-center font-mono focus:outline-none"
                                />
                              </label>
                              <label className="flex flex-col gap-1 text-xs text-fg-muted">
                                Ignorar al inicio
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setIgnorarInicio((n) => Math.max(0, n - 1))}
                                    disabled={aplicandoRegex}
                                    className="bg-panel border border-border rounded-md w-7 h-7 text-fg-muted hover:text-fg"
                                  >
                                    −
                                  </button>
                                  <span className="w-5 text-center text-sm text-fg">{ignorarInicio}</span>
                                  <button
                                    type="button"
                                    onClick={() => setIgnorarInicio((n) => n + 1)}
                                    disabled={aplicandoRegex}
                                    className="bg-panel border border-border rounded-md w-7 h-7 text-fg-muted hover:text-fg"
                                  >
                                    +
                                  </button>
                                </div>
                              </label>
                              <label className="flex flex-col gap-1 text-xs text-fg-muted">
                                Ignorar al final
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setIgnorarFin((n) => Math.max(0, n - 1))}
                                    disabled={aplicandoRegex}
                                    className="bg-panel border border-border rounded-md w-7 h-7 text-fg-muted hover:text-fg"
                                  >
                                    −
                                  </button>
                                  <span className="w-5 text-center text-sm text-fg">{ignorarFin}</span>
                                  <button
                                    type="button"
                                    onClick={() => setIgnorarFin((n) => n + 1)}
                                    disabled={aplicandoRegex}
                                    className="bg-panel border border-border rounded-md w-7 h-7 text-fg-muted hover:text-fg"
                                  >
                                    +
                                  </button>
                                </div>
                              </label>
                              <button
                                type="button"
                                onClick={aplicarRegex}
                                disabled={aplicandoRegex || !columnaOrigenRegex || !patronEfectivo}
                                className="bg-brand-teal hover:bg-brand-teal-dark disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap h-[34px]"
                              >
                                {aplicandoRegex ? 'Aplicando…' : 'Aplicar y revalidar'}
                              </button>
                            </div>
                          )}

                          {!modoAvanzado && (
                            <p className="text-[11px] text-fg-muted">
                              Mirá abajo la previsualización con tus datos y ajustá los números hasta que quede bien
                              en todas las filas de ejemplo.
                            </p>
                          )}

                          {previsualizacionRegex === 'invalida' && (
                            <p className="text-xs text-red-600 dark:text-red-400">Regex inválida.</p>
                          )}
                          {previsualizacionRegex && previsualizacionRegex !== 'invalida' && (
                            <div className="flex flex-col gap-2 bg-panel border border-border rounded-md p-2">
                              <p className="text-[11px] font-semibold text-fg-muted uppercase tracking-wide">
                                Previsualización — todos los valores de "{columnaOrigenRegex}"
                              </p>

                              {previsualizacionRegex.coinciden.length > 0 && (
                                <CasoPrevisualizacion
                                  clave="coinciden"
                                  abierto={!!casosExpandidos.coinciden}
                                  onToggle={() => setCasosExpandidos((prev) => ({ ...prev, coinciden: !prev.coinciden }))}
                                  titulo={`✓ Coinciden`}
                                  cantidadValores={previsualizacionRegex.coinciden.length}
                                  totalFilas={previsualizacionRegex.coinciden.reduce((s, v) => s + v.total, 0)}
                                  colorClase="text-brand-teal-dark dark:text-brand-teal-bright"
                                >
                                  {previsualizacionRegex.coinciden.slice(0, 6).map((p, i) => (
                                    <div key={i} className="flex items-center gap-2 text-xs font-mono">
                                      <span className="text-fg-muted truncate max-w-[45%]">{p.origen}</span>
                                      <span className="text-fg-muted">→</span>
                                      <span className="text-brand-teal-dark dark:text-brand-teal-bright font-semibold">{p.extraido}</span>
                                    </div>
                                  ))}
                                  {previsualizacionRegex.coinciden.length > 6 && (
                                    <p className="text-[11px] text-fg-muted">
                                      …y {previsualizacionRegex.coinciden.length - 6} valores distintos más.
                                    </p>
                                  )}
                                </CasoPrevisualizacion>
                              )}

                              {previsualizacionRegex.gruposSinCoincidencia.map((grupo) => {
                                const clave = `sin-${grupo.segmentos}`
                                const tieneRegla = reglasAlternativas[grupo.segmentos] != null
                                const ignorar = ignorarPorGrupo[grupo.segmentos] ?? { inicio: ignorarInicio, fin: ignorarFin }
                                const patronGrupo = !modoAvanzado
                                  ? construirPatronSimple(separadorSimple, ignorar.inicio, ignorar.fin)
                                  : ''
                                let previewGrupo: { origen: string; extraido: string | null }[] = []
                                if (patronGrupo) {
                                  try {
                                    const regexGrupo = new RegExp(patronGrupo)
                                    previewGrupo = grupo.valores.slice(0, 5).map((v) => {
                                      const m = v.origen.match(regexGrupo)
                                      return { origen: v.origen, extraido: m ? (m[1] ?? m[0]) : null }
                                    })
                                  } catch {
                                    previewGrupo = []
                                  }
                                }
                                return (
                                  <CasoPrevisualizacion
                                    key={clave}
                                    clave={clave}
                                    abierto={!!casosExpandidos[clave]}
                                    onToggle={() => setCasosExpandidos((prev) => ({ ...prev, [clave]: !prev[clave] }))}
                                    titulo={
                                      (grupo.segmentos > 0 ? `⚠ No coinciden — ${grupo.segmentos} segmentos` : '⚠ No coinciden') +
                                      (tieneRegla ? ' · regla guardada ✓' : '')
                                    }
                                    cantidadValores={grupo.valores.length}
                                    totalFilas={grupo.totalFilas}
                                    colorClase={tieneRegla ? 'text-brand-teal-dark dark:text-brand-teal-bright' : 'text-red-600 dark:text-red-400'}
                                  >
                                    {grupo.valores.slice(0, 6).map((v, i) => (
                                      <div key={i} className="flex items-center gap-2 text-xs font-mono">
                                        <span className="text-fg-muted truncate">{v.origen}</span>
                                      </div>
                                    ))}
                                    {grupo.valores.length > 6 && (
                                      <p className="text-[11px] text-fg-muted">…y {grupo.valores.length - 6} valores distintos más.</p>
                                    )}

                                    {!modoAvanzado && grupo.segmentos > 0 && (
                                      <div className="flex flex-col gap-2 mt-1 pt-2 border-t border-border">
                                        <p className="text-[11px] font-semibold text-fg-muted uppercase tracking-wide">
                                          Regla específica para este grupo
                                        </p>
                                        <div className="flex items-end gap-3 flex-wrap">
                                          <label className="flex flex-col gap-1 text-[11px] text-fg-muted">
                                            Ignorar al inicio
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setIgnorarPorGrupo((prev) => ({
                                                    ...prev,
                                                    [grupo.segmentos]: { inicio: Math.max(0, ignorar.inicio - 1), fin: ignorar.fin },
                                                  }))
                                                }
                                                className="bg-panel border border-border rounded-md w-6 h-6 text-fg-muted hover:text-fg"
                                              >
                                                −
                                              </button>
                                              <span className="w-5 text-center text-xs text-fg">{ignorar.inicio}</span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setIgnorarPorGrupo((prev) => ({
                                                    ...prev,
                                                    [grupo.segmentos]: { inicio: ignorar.inicio + 1, fin: ignorar.fin },
                                                  }))
                                                }
                                                className="bg-panel border border-border rounded-md w-6 h-6 text-fg-muted hover:text-fg"
                                              >
                                                +
                                              </button>
                                            </div>
                                          </label>
                                          <label className="flex flex-col gap-1 text-[11px] text-fg-muted">
                                            Ignorar al final
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setIgnorarPorGrupo((prev) => ({
                                                    ...prev,
                                                    [grupo.segmentos]: { inicio: ignorar.inicio, fin: Math.max(0, ignorar.fin - 1) },
                                                  }))
                                                }
                                                className="bg-panel border border-border rounded-md w-6 h-6 text-fg-muted hover:text-fg"
                                              >
                                                −
                                              </button>
                                              <span className="w-5 text-center text-xs text-fg">{ignorar.fin}</span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setIgnorarPorGrupo((prev) => ({
                                                    ...prev,
                                                    [grupo.segmentos]: { inicio: ignorar.inicio, fin: ignorar.fin + 1 },
                                                  }))
                                                }
                                                className="bg-panel border border-border rounded-md w-6 h-6 text-fg-muted hover:text-fg"
                                              >
                                                +
                                              </button>
                                            </div>
                                          </label>
                                          {!tieneRegla ? (
                                            <button
                                              type="button"
                                              onClick={() => setReglasAlternativas((prev) => ({ ...prev, [grupo.segmentos]: patronGrupo }))}
                                              disabled={!patronGrupo}
                                              className="bg-brand-teal hover:bg-brand-teal-dark disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap h-[26px] flex items-center"
                                            >
                                              Guardar regla para este grupo
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setReglasAlternativas((prev) => {
                                                  const resto = { ...prev }
                                                  delete resto[grupo.segmentos]
                                                  return resto
                                                })
                                              }
                                              className="bg-surface border border-border hover:text-fg text-fg-muted text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap h-[26px] flex items-center"
                                            >
                                              Quitar regla
                                            </button>
                                          )}
                                        </div>
                                        {previewGrupo.length > 0 && (
                                          <div className="flex flex-col gap-1">
                                            {previewGrupo.map((p, i) => (
                                              <div key={i} className="flex items-center gap-2 text-xs font-mono">
                                                <span className="text-fg-muted truncate max-w-[45%]">{p.origen}</span>
                                                <span className="text-fg-muted">→</span>
                                                {p.extraido !== null ? (
                                                  <span className="text-brand-teal-dark dark:text-brand-teal-bright font-semibold">{p.extraido}</span>
                                                ) : (
                                                  <span className="text-red-600 dark:text-red-400 italic">no coincide</span>
                                                )}
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </CasoPrevisualizacion>
                                )
                              })}

                              {!previsualizacionRegex.coinciden.length && !previsualizacionRegex.gruposSinCoincidencia.length && (
                                <p className="text-xs text-fg-muted">Sin valores para previsualizar todavía.</p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </fieldset>

        {datosGrafica.length > 1 && (
          <div className="border border-border rounded-lg p-3 flex flex-col gap-1 bg-surface">
            <p className="text-sm font-semibold text-fg">
              Distribución de los datos {esNumerico ? '(rangos de valores)' : '(valores más frecuentes)'}
            </p>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={datosGrafica} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <XAxis
                  dataKey="etiqueta"
                  tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 9 }}
                  interval={0}
                  angle={datosGrafica.length > 4 ? -35 : 0}
                  textAnchor={datosGrafica.length > 4 ? 'end' : 'middle'}
                />
                <YAxis tick={{ fill: isDark ? '#94a3b8' : '#64748b', fontSize: 10 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: isDark ? '#1e293b' : '#ffffff',
                    border: `1px solid ${isDark ? '#334155' : '#e2e8e4'}`,
                    borderRadius: 6,
                    fontSize: 12,
                  }}
                  labelStyle={{ color: isDark ? '#e2e8f0' : '#0f172a' }}
                  formatter={(v) => [v, 'Filas']}
                />
                <Bar dataKey="total" radius={[3, 3, 0, 0]}>
                  {datosGrafica.map((d) => (
                    <Cell key={d.etiqueta} fill={BARRA_COLOR} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="bg-surface border border-border text-fg-muted hover:text-fg text-sm font-semibold px-4 py-2 rounded-md transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}

// Fila colapsable de la previsualización de regex (un "caso": coinciden, o
// no-coinciden-con-N-segmentos). Colapsado por defecto porque con columnas
// como "codigo_metadato" puede haber decenas de valores distintos por grupo.
function CasoPrevisualizacion({
  clave,
  abierto,
  onToggle,
  titulo,
  cantidadValores,
  totalFilas,
  colorClase,
  children,
}: {
  clave: string
  abierto: boolean
  onToggle: () => void
  titulo: string
  cantidadValores: number
  totalFilas: number
  colorClase: string
  children: ReactNode
}) {
  return (
    <div className="border border-border rounded-md overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 px-2 py-1.5 bg-surface text-left"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <span className={`text-fg-muted text-[10px] transition-transform ${abierto ? 'rotate-90' : ''}`}>▶</span>
          <span className={`text-xs font-semibold truncate ${colorClase}`}>{titulo}</span>
          <span className="text-[11px] text-fg-muted whitespace-nowrap">
            ({cantidadValores} {cantidadValores === 1 ? 'valor' : 'valores'}, {totalFilas} {totalFilas === 1 ? 'fila' : 'filas'})
          </span>
        </span>
      </button>
      {abierto && <div className="flex flex-col gap-1 px-2 py-2 border-t border-border" key={clave}>{children}</div>}
    </div>
  )
}

interface GrupoValoresInvalidos {
  key: string
  titulo: string
  valores: ValorInvalidoConteo[]
  // Si está presente, el grupo permite una corrección masiva de un solo
  // click que transforma cada valor distinto (ej. "77,4" -> "77.4") en vez
  // de requerir escribir el valor correcto uno por uno.
  transformar?: (valor: string) => string
  descripcionAccionMasiva?: string
  textoAccionMasiva?: string
}

const REGEX_COMA_DECIMAL = /^-?\d+,\d+$/

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Separador + cuántos segmentos ignorar al inicio/final -> regex equivalente.
// Compartida entre el patrón principal y las reglas alternativas por grupo
// (ver `reglasAlternativas`), ya que ambas resuelven el mismo "modo simple".
function construirPatronSimple(separador: string, ignorarInicio: number, ignorarFin: number): string {
  if (!separador) return ''
  const sep = escapeRegExp(separador)
  const prefijo = ignorarInicio > 0 ? `^(?:[^${sep}]*${sep}){${ignorarInicio}}` : '^'
  const sufijo = ignorarFin > 0 ? `(?:${sep}[^${sep}]*){${ignorarFin}}$` : '$'
  return `${prefijo}(.+?)${sufijo}`
}

// Agrupa los valores inválidos por "tipo de error" para mostrarlos en
// desplegables en vez de una lista plana. Para columnas numéricas separa los
// que solo fallan por usar coma decimal (corregibles en bloque) de los que
// son texto/valores desconocidos (requieren corrección manual por valor).
function clasificarValoresInvalidos(valores: ValorInvalidoConteo[] | null, esNumerico: boolean): GrupoValoresInvalidos[] {
  if (!valores || !valores.length) return []
  if (!esNumerico) return [{ key: 'invalidos', titulo: 'Valores inválidos', valores }]

  const conComaDecimal: ValorInvalidoConteo[] = []
  const desconocidos: ValorInvalidoConteo[] = []
  for (const v of valores) {
    if (v.valor && REGEX_COMA_DECIMAL.test(v.valor.trim())) conComaDecimal.push(v)
    else desconocidos.push(v)
  }

  const grupos: GrupoValoresInvalidos[] = []
  if (conComaDecimal.length) {
    grupos.push({
      key: 'coma-decimal',
      titulo: 'Formato inválido — coma decimal',
      valores: conComaDecimal,
      transformar: (valor) => valor.replace(',', '.'),
      descripcionAccionMasiva: 'Reemplazar la coma por punto en todos los valores de este grupo.',
      textoAccionMasiva: 'Reemplazar , por . en todos',
    })
  }
  if (desconocidos.length) {
    grupos.push({ key: 'desconocidos', titulo: 'Valores desconocidos', valores: desconocidos })
  }
  return grupos
}

const MAX_BINS = 10

// Agrupa valores numéricos en rangos iguales (histograma) en vez de graficar
// un total por valor exacto -distinto de las columnas categóricas/texto, un
// campo numérico (ej. soil_temp) casi no repite valores: sin esto, la
// gráfica sería una barra de altura 1 por cada dato, ilegible.
function histogramaNumerico(valores: ValorConteo[]): { etiqueta: string; total: number }[] {
  const puntos: { num: number; total: number }[] = []
  for (const v of valores) {
    const num = Number(String(v.valor).replace(',', '.'))
    if (Number.isFinite(num)) puntos.push({ num, total: v.total })
  }
  if (!puntos.length) return []

  const min = Math.min(...puntos.map((p) => p.num))
  const max = Math.max(...puntos.map((p) => p.num))
  if (min === max) return [{ etiqueta: formatearNumero(min), total: puntos.reduce((s, p) => s + p.total, 0) }]

  const ancho = (max - min) / MAX_BINS
  const bins = Array.from({ length: MAX_BINS }, () => 0)
  for (const p of puntos) {
    const idx = Math.min(Math.floor((p.num - min) / ancho), MAX_BINS - 1)
    bins[idx] += p.total
  }
  return bins.map((total, i) => ({
    etiqueta: `${formatearNumero(min + i * ancho)}–${formatearNumero(min + (i + 1) * ancho)}`,
    total,
  }))
}

function formatearNumero(n: number): string {
  return n.toLocaleString('es-CO', { maximumFractionDigits: 1 })
}
