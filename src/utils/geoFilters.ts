import type { CategoriaDato, FilterState, GeoResumenFilters, Metodologia } from '@/types'

// "general" y "flujos" son la misma categoría de dato para el mapa -la
// diferencia entre esas dos metodologías es solo el recuadro de filtros que
// se muestra, no qué trae /api/geo/sitios//resumen-. "torre" sí es su propia
// categoría -se desagrega por variable, no por gas-.
export function metodologiaToCategoria(metodologia: Metodologia): CategoriaDato {
  return metodologia === 'biomasa' || metodologia === 'cos' || metodologia === 'torre' ? metodologia : 'flujos'
}

const pad = (n: number) => String(n).padStart(2, '0')

// Año/mes/día del panel de filtros se traducen al rango desde/hasta que
// espera /api/geo/resumen/ -no hay un date-range picker libre, se arma a
// partir de esos tres selectores anidados-. Si hay día, el rango es ese
// único día; si hay mes (sin día), todo el mes; si solo hay año, todo el año.
export function buildRangoFechas(filters: FilterState): { desde: string; hasta: string } | null {
  if (filters.year == null) return null
  const { year } = filters
  if (filters.month == null) {
    return { desde: `${year}-01-01`, hasta: `${year}-12-31` }
  }
  const mes = filters.month
  if (filters.day == null) {
    const ultimoDia = new Date(year, mes, 0).getDate()
    return { desde: `${year}-${pad(mes)}-01`, hasta: `${year}-${pad(mes)}-${pad(ultimoDia)}` }
  }
  const fecha = `${year}-${pad(mes)}-${pad(filters.day)}`
  return { desde: fecha, hasta: fecha }
}

// El gas, analizador y día/noche solo aplican cuando la categoría es "flujos"
// -biomasa/cos/torre no los soportan-. La variable de torre es el análogo
// del gas para la categoría "torre".
export function buildGeoResumenBaseFilters(
  filters: FilterState,
  metodologia: Metodologia,
  flujosFiltros?: { analizadorId?: number | string | null; condicionLuzId?: number | string | null },
  torreVariable?: string | null
): GeoResumenFilters {
  const categoria = metodologiaToCategoria(metodologia)
  const f: GeoResumenFilters = { categoria }
  if (categoria === 'flujos') {
    f.gas = filters.gas
    if (flujosFiltros?.analizadorId != null) f.analizador = flujosFiltros.analizadorId
    if (flujosFiltros?.condicionLuzId != null) f.condicion_luz = String(flujosFiltros.condicionLuzId)
  }
  if (categoria === 'torre' && torreVariable) {
    f.variable = torreVariable
  }
  const rango = buildRangoFechas(filters)
  if (rango) {
    f.desde = rango.desde
    f.hasta = rango.hasta
  }
  if (filters.proyectoId != null) f.proyecto = filters.proyectoId
  return f
}
