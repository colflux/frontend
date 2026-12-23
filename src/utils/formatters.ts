import type { CategoriaDato } from '@/types'

export const GAS_COLORS: Record<string, string> = {
  CO2: '#198A77',
  CH4: '#DF5B26',
  N2O: '#57270F',
}

// Color y etiqueta de las categorías sin sub-filtro de gas (biomasa/cos),
// para pintar el mapa en modo "sitios" cuando esa es la metodología activa.
// "torre" sí tiene sub-filtro (variable), pero usa un color fijo igual -el
// filtro no es por gas, no hay una paleta por variable como GAS_COLORS-.
export const CATEGORIA_COLORS: Record<'biomasa' | 'cos' | 'torre', string> = {
  biomasa: '#739E5B',
  cos: '#57270F',
  torre: '#2FBFA3',
}

export const CATEGORIA_LABELS: Record<CategoriaDato, string> = {
  flujos: 'Flujos',
  biomasa: 'Biomasa',
  cos: 'COS',
  torre: 'Torre EC',
}

// Variable de torre EC (MuestraTorre.tipo_variable) -mismas 24 opciones y
// mismas etiquetas que TIPO_VARIABLE_CHOICES en backend/app/models/torre.py,
// agrupadas por familia para el selector del panel de filtros.
export const TORRE_VARIABLE_GROUPS: { label: string; opciones: { value: string; label: string; icono: string }[] }[] = [
  {
    label: 'Flujos + control de calidad',
    opciones: [
      { value: 'co2_flux', label: 'Flujo de CO₂', icono: '🟢' },
      { value: 'ch4_flux', label: 'Flujo de CH₄', icono: '🟠' },
      { value: 'h2o_flux', label: 'Flujo de H₂O', icono: '💧' },
      { value: 'h_flux', label: 'Calor sensible (H)', icono: '🌡️' },
      { value: 'le_flux', label: 'Calor latente (LE)', icono: '♨️' },
      { value: 'tau', label: 'Esfuerzo cortante (Tau)', icono: '🌀' },
    ],
  },
  {
    label: 'Turbulencia',
    opciones: [
      { value: 'ustar', label: 'Velocidad de fricción (u*)', icono: '💨' },
      { value: 'tke', label: 'Energía cinética turbulenta (TKE)', icono: '🌪️' },
      { value: 'monin_obukhov_length', label: 'Longitud de Monin-Obukhov (L)', icono: '📏' },
      { value: 'bowen_ratio', label: 'Razón de Bowen', icono: '⚖️' },
    ],
  },
  {
    label: 'Aire y viento',
    opciones: [
      { value: 'air_temperature', label: 'Temperatura del aire', icono: '🌡️' },
      { value: 'air_pressure', label: 'Presión atmosférica', icono: '🔵' },
      { value: 'relative_humidity', label: 'Humedad relativa', icono: '💦' },
      { value: 'vpd', label: 'Déficit de presión de vapor (VPD)', icono: '📉' },
      { value: 'air_density', label: 'Densidad del aire', icono: '🌫️' },
      { value: 'wind_speed', label: 'Velocidad del viento', icono: '🌬️' },
      { value: 'wind_dir', label: 'Dirección del viento', icono: '🧭' },
    ],
  },
  {
    label: 'ReddyProc (postprocesamiento)',
    opciones: [
      { value: 'nee_f', label: 'NEE con gap-filling', icono: '🔄' },
      { value: 'reco', label: 'Respiración del ecosistema (Reco)', icono: '🫁' },
      { value: 'gpp_f', label: 'Productividad primaria bruta (GPP)', icono: '🌿' },
      { value: 'ustar_used', label: 'Umbral de u* usado en el filtrado', icono: '✅' },
    ],
  },
]

export const TORRE_VARIABLE_LABELS: Record<string, string> = Object.fromEntries(
  TORRE_VARIABLE_GROUPS.flatMap((g) => g.opciones.map((o) => [o.value, o.label]))
)

// Umbrales fijos [min, max] por variable de torre EC, para que la escala de
// color del footprint no cambie según el rango de datos filtrado (año,
// región, etc.) -son valores típicos de literatura de eddy covariance, un
// punto de partida razonable; ajustar si no calzan con los datos reales de
// páramo/humedal colombianos-.
export const TORRE_VARIABLE_RANGES: Record<string, [number, number]> = {
  co2_flux: [-20, 20],
  ch4_flux: [-50, 200],
  h2o_flux: [0, 10],
  h_flux: [-100, 600],
  le_flux: [-50, 600],
  tau: [0, 1],
  ustar: [0, 1.5],
  tke: [0, 5],
  monin_obukhov_length: [-500, 500],
  bowen_ratio: [-2, 10],
  air_temperature: [-5, 35],
  air_pressure: [60, 101],
  relative_humidity: [0, 100],
  vpd: [0, 3],
  air_density: [0.9, 1.3],
  wind_speed: [0, 15],
  wind_dir: [0, 360],
  nee_f: [-20, 20],
  reco: [0, 15],
  gpp_f: [0, 30],
  ustar_used: [0, 1],
}

// Paleta general para gráficas categóricas (torta/barras) sin un color de
// dominio propio (proyecto, ecosistema, estado de conservación, …).
export const PIE_COLORS = ['#198A77', '#739E5B', '#F2B91B', '#DF5B26', '#57270F', '#94a3b8']

export const GAS_LABELS: Record<string, string> = {
  CO2: 'CO₂ — Dióxido de carbono',
  CH4: 'CH₄ — Metano',
  N2O: 'N₂O — Óxido nitroso (próximamente)',
}

// Fórmula corta de cada gas, para títulos y etiquetas.
export const GAS_CORTO: Record<string, string> = {
  CO2: 'CO₂',
  CH4: 'CH₄',
  N2O: 'N₂O',
}

export const UNIDAD_LABELS: Record<string, string> = {
  g_m2_h: 'g/m²/h',
  umol_m2_s: 'µmol/m²/s',
  nmol_m2_s: 'nmol/m²/s',
  tonc_ha: 'TonC/ha',
  pct: '%',
}

export const formatUnidad = (unidad: string): string => UNIDAD_LABELS[unidad] ?? unidad

export const formatValor = (valor: number | null, unidad: string): string =>
  valor == null
    ? 'Sin datos'
    : `${valor.toLocaleString('es-CO', { maximumFractionDigits: 3 })} ${formatUnidad(unidad)}`
