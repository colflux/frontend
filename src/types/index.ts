export type GasType = 'CO2' | 'CH4' | 'N2O'

export interface FilterState {
  year: number | null
  // Mes (1-12) y día (1-31) acotan aún más el rango de fechas dentro del año
  // elegido -solo tienen sentido si `year` está definido-.
  month: number | null
  day: number | null
  gas: GasType
  proyectoId: number | null
}

export type MapViewMode = 'sitios' | 'regiones'

// Metodología seleccionada en el panel de filtros: define qué recuadro de
// filtros condicionales se muestra debajo de los filtros transversales.
export type Metodologia = 'general' | 'biomasa' | 'cos' | 'flujos' | 'torre'

// Categoría de dato que consume el mapa (/api/geo/sitios/, /api/geo/resumen/):
// "general" y "flujos" comparten la misma categoría "flujos" -la diferencia
// entre esas dos metodologías es solo qué recuadro de filtros se muestra,
// no qué datos trae el mapa-. "torre" es su propia categoría -desagregada
// por variable de torre EC en vez de por gas-.
export type CategoriaDato = 'flujos' | 'biomasa' | 'cos' | 'torre'

// Selección de drill-down geográfico (departamento/municipio/vereda).
// "vereda" agrupa también manzana: el backend no expone un nivel separado.
export interface GeoDrillEntity {
  id: number
  nombre: string
}

// ── mediciones crudas de flujo (/api/geo/series/) ───────────────────

export interface SerieLectura {
  fecha: string
  valor: number
  unidad: string
  gas: string
  condicion_luz: string | null
  analizador_id: number | null
  analizador: string | null
  sitio_id: number
  sitio_nombre: string
  departamento_id: number | null
  departamento: string | null
  proyecto_id: number
  proyecto_nombre: string
}

export interface SerieResponse {
  count: number
  resultados: SerieLectura[]
}

// ── mediciones crudas de torre EC (/api/geo/series-torre/) ──────────

export interface SerieTorreLectura {
  fecha: string
  valor: number | null
  unidad: string | null
  variable: string
  sitio_id: number
  sitio_nombre: string
}

export interface SerieTorreResponse {
  count: number
  resultados: SerieTorreLectura[]
}

export interface SerieTorreFilters {
  variable: string
  sitio?: number
  desde?: string
  hasta?: string
}

export interface SeriesFilters {
  anio?: number
  gas?: GasType
  sitio?: number
  proyecto?: number
  vereda?: number
  municipio?: number
  departamento?: number
  region?: number
  analizador?: number | string
  condicion_luz?: string
}

// ── sitios georreferenciados (GeoJSON) ──────────────────────────────

export interface SitioProyecto {
  id: number
  nombre: string
}

export interface SitioUnidadMuestreo {
  id: number
  nombre: string
  tipo: string
  unidad_experimental: string | null
}

export interface UltimaMedicionCO2 {
  fecha: string
  valor: number | null
  unidad: string
}

export interface RangoFechas {
  desde: string | null
  hasta: string | null
}

export interface ResumenGas {
  total_muestras: number
  rango_fechas: RangoFechas
  ultima_medicion: UltimaMedicionCO2 | null
}

// Resumen de una categoría sin sub-filtro propio (biomasa, cos) — misma
// forma que ResumenGas pero sin desagregar más.
export type ResumenSimple = ResumenGas

export interface SitioProperties {
  id: number
  nombre: string
  municipio: string | null
  departamento: string | null
  altitud: number | null
  uso_actual: string | null
  estado_conservacion: string | null
  proyectos: SitioProyecto[]
  unidades_muestreo: SitioUnidadMuestreo[]
  total_muestras_co2: number
  rango_fechas: RangoFechas
  ultima_medicion_co2: UltimaMedicionCO2 | null
  resumen_por_gas: Partial<Record<GasType, ResumenGas>>
  resumen_biomasa: ResumenSimple | null
  resumen_cos: ResumenSimple | null
  // Resumen desagregado por variable de torre EC (co2_flux, ustar,
  // air_temperature…), mismo criterio que resumen_por_gas. Solo incluye
  // las variables con muestras registradas en el sitio.
  resumen_torre: Partial<Record<string, ResumenGas>>
}

export interface SitioFeature {
  type: 'Feature'
  geometry: { type: 'Point'; coordinates: [number, number] }
  properties: SitioProperties
}

export interface SitiosFeatureCollection {
  type: 'FeatureCollection'
  features: SitioFeature[]
}

// ── tabla desnormalizada por proyecto/sitio (/api/proyectos/<id>/datos/) ──

export type VistaDatos =
  | 'submuestra_gei'
  | 'unidad_muestreo'
  | 'clima'
  | 'mom'
  | 'cos'
  | 'biomasa'
  | 'torre'

export interface ColumnaDatos {
  clave: string
  modelo: string
  campo: string
  verbose_name: string
}

export type FilaDatos = Record<string, string | number | null>

export interface DatosProyectoResponse {
  total: number
  offset: number
  limite: number
  columnas: ColumnaDatos[]
  filas: FilaDatos[]
  vistas: VistaDatos[]
  advertencia?: string
  // Solo presente en vistas con fila de pestañas por valor (ej. "torre"):
  // valores que de verdad existen en esta carga para esa columna, no el
  // catálogo completo de choices del modelo.
  facetas?: string[]
}

export interface DatosProyectoFilters {
  vista?: VistaDatos
  sitio?: number
  filtros?: Record<string, string>
  // Igual que en GeoResumenFilters: acotan por vereda/municipio/departamento/
  // región y por rango de fechas -solo aplican si el modelo base de la vista
  // tiene esos campos; si no, el backend los ignora sin error-.
  vereda?: number
  municipio?: number
  departamento?: number
  region?: number
  desde?: string
  hasta?: string
  offset?: number
  limite?: number
}

// ── resumen geográfico agregado con drill-down (/api/geo/resumen/) ──

export type GeoNivel = 'region' | 'departamento' | 'municipio' | 'vereda' | 'sitio'

export interface GeoResumenProperties {
  id: number
  nombre: string
  total_muestras: number
  promedio: number | null
  minimo: number | null
  maximo: number | null
  rango_fechas: RangoFechas
  ultima_medicion: UltimaMedicionCO2 | null
  departamento_id?: number
  departamento?: string
  municipio_id?: number
  municipio?: string
}

export type GeoResumenGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] }
  | { type: 'Point'; coordinates: [number, number] }

export interface GeoResumenFeature {
  type: 'Feature'
  geometry: GeoResumenGeometry | null
  properties: GeoResumenProperties
}

export interface GeoResumenFeatureCollection {
  type: 'FeatureCollection'
  features: GeoResumenFeature[]
  excluidos?: number
  categoria?: CategoriaDato
  // Unidad fija de la categoría (biomasa/cos); null en flujos -ahí la unidad
  // puede variar por grupo según el gas, y va en cada ultima_medicion-.
  unidad?: string | null
}

export interface GeoResumenFilters {
  categoria?: CategoriaDato
  gas?: GasType
  anio?: number
  desde?: string
  hasta?: string
  proyecto?: number
  departamento?: number
  municipio?: number
  vereda?: number
  region?: number
  // Solo aplican cuando categoria es "flujos" -las demás categorías no
  // tienen estos campos en el backend-.
  analizador?: number | string
  condicion_luz?: string
  // Código de la unidad (umol_m2_s, g_m2_h…): los promedios de flujos solo
  // tienen sentido dentro de una misma unidad.
  unidad?: string
  // Variable de torre EC (MuestraTorre.tipo_variable) -solo aplica cuando
  // categoria es "torre"-.
  variable?: string
}

// Filtros de /api/geo/sitios/: los mismos que GeoResumenFilters salvo
// "categoria" -sitios siempre trae las tres categorías a la vez, desagregadas
// en resumen_por_gas/resumen_biomasa/resumen_cos-.
export type SitiosFilters = Omit<GeoResumenFilters, 'categoria'>

// ── resumen categórico no geográfico (/api/geo/resumen-categorico/) ─

export type DimensionCategorica =
  | 'proyecto'
  | 'unidad_experimental'
  | 'ecosistema'
  | 'estado_conservacion'
  | 'analizador'
  | 'condicion_luz'

export interface ResumenCategoricoItem {
  id: number | string
  nombre: string
  total_muestras: number
  promedio: number | null
  minimo: number | null
  maximo: number | null
  rango_fechas: RangoFechas
  ultima_medicion: UltimaMedicionCO2 | null
}

export interface ResumenCategoricoResponse {
  dimension: DimensionCategorica
  resultados: ResumenCategoricoItem[]
}

export type ResumenCategoricoFilters = GeoResumenFilters

// Agrupación temporal de las gráficas con selector Mes/Año.
export type Agrupacion = 'mes' | 'anio'

// ── filtros compartidos de los reportes de biomasa/cos/mom/instalación
// (no tienen gas/analizador/condicion_luz -esos campos solo existen en
// flujos-, pero sí proyecto/sitio/ubicación/fecha, igual que GeoResumenFilters) ──

export interface ReporteGeoFilters {
  proyecto?: number
  sitio?: number
  vereda?: number
  municipio?: number
  departamento?: number
  region?: number
  desde?: string
  hasta?: string
}

// ── biomasa por taxón y producción (/api/reportes/biomasa/) ─────────

export type DimensionBiomasa = 'familia' | 'genero' | 'especie'

export interface BiomasaTaxonItem {
  nombre: string
  total_individuos: number
  dap_promedio_cm: number | null
  altura_promedio_m: number | null
}

export interface BiomasaTaxonResponse {
  dimension: DimensionBiomasa
  metrica: 'conteo_individuos'
  resultados: BiomasaTaxonItem[]
}

export interface BiomasaProduccionPunto {
  fecha: string
  prod_biomasa_g: number | null
  prom_tonc_ha: number | null
  sitio_id: number | null
  sitio_nombre: string | null
  departamento: string | null
}

export interface BiomasaProduccionResponse {
  count: number
  resultados: BiomasaProduccionPunto[]
}

// ── COS por rango de profundidad (/api/reportes/cos/) ───────────────

export interface CosProfundidadItem {
  rango_profundidad: string
  carbono_pct_promedio: number
  total_muestras: number
}

export interface CosProfundidadResponse {
  resultados: CosProfundidadItem[]
}

// ── MOM: tendencia de carbono en hojarasca (/api/reportes/mom/) ─────

export interface MomTendenciaPunto {
  periodo: string
  carbono_hojarasca_g_m2_promedio: string | number
  total_muestras: number
}

export interface MomTendenciaResponse {
  agrupar: Agrupacion
  resultados: MomTendenciaPunto[]
}

// ── reglas de autollenado (/api/reglas-autollenado/) ────────────────

export interface ReglaAutollenado {
  codigo: string
  nombre: string
  descripcion: string
  modelo_destino: string
  campo_destino: string
  pendientes: number
  tiene_validacion: boolean
}

export interface ParametroSchema {
  clave: string
  etiqueta: string
  tipo: 'time' | 'number'
}

export interface EjemploCandidato {
  objeto_id: number
  valor_nuevo: string
  contexto: Record<string, string | number | null> & { caso?: string }
}

export interface CasoRegla {
  clave: string
  etiqueta: string
  cantidad: number
  ejemplo: EjemploCandidato[]
}

export interface ValidacionFila {
  condicion_luz: string
  etiqueta: string
  cantidad: number
  hora_min: string | null
  hora_max: string | null
  histograma: number[]
}

export interface HistorialAplicacion {
  lote: string
  fecha: string
  cantidad: number
  deshecho: boolean
  deshecha_en: string | null
}

export interface DetalleRegla {
  codigo: string
  nombre: string
  descripcion: string
  modelo_destino: string
  campo_destino: string
  parametros: Record<string, string>
  parametros_schema: ParametroSchema[]
  pendientes: number
  ejemplo: EjemploCandidato[]
  casos: CasoRegla[]
  validacion: ValidacionFila[] | null
  historial: HistorialAplicacion[]
}

// ── wizard de carga ETL (/api/fuentes-datos/{id}/upload/, /api/etl/*) ──

export interface ColumnaOrigen {
  nombre: string
  dtype: string
  nulls: number
  muestra: (string | number | null)[]
  valores_unicos: string[]
  sugerencias_hora: Record<string, string>
  interpretaciones_hora: Record<string, string>
}

export interface MapeoColumnaPrevio {
  columna_origen: string
  hoja_origen?: string | null
  modelo_destino: string | null
  campo_destino: string | null
  transformacion: string
  regex_patron: string | null
  mapeo_valores: Record<string, string> | null
  valor_constante: string | null
  estrategia_nulos: string | null
  valor_relleno_manual: string | null
}

// ── EDA (exploratory data analysis) de la fuente recién analizada — viene
// incluido en AnalizarFuenteResponse.eda, calculado en el backend sobre el
// DataFrame completo (no solo la muestra de ColumnaOrigen) ─────────────

export interface EdaTopValor {
  valor: string
  conteo: number
}

export interface EdaColumna {
  nombre: string
  dtype: string
  total: number
  nulls: number
  nulls_pct: number
  valores_unicos: number
  // Numéricas: minimo/maximo/promedio/desviacion/outliers.
  // Fechas: solo minimo/maximo (como string).
  // Categóricas/texto: top_valores.
  minimo: number | string | null
  maximo: number | string | null
  promedio: number | null
  desviacion: number | null
  outliers: number | null
  top_valores: EdaTopValor[] | null
  // Solo se puebla cuando el archivo tiene varias hojas: de qué hoja viene
  // esta columna (la activa, o alguna de las demás que también se analizan).
  hoja: string | null
}

export interface EdaResultado {
  total_filas: number
  total_columnas: number
  columnas: EdaColumna[]
  filas_duplicadas: number
  columnas_con_muchos_nulos: string[]
  columnas_con_outliers: string[]
}

export interface HojaAnalizada {
  total_filas: number
  columnas: ColumnaOrigen[]
  mapeos: MapeoColumnaPrevio[]
}

export interface AnalizarFuenteResponse {
  carga_id: number
  sheets: string[]
  hoja_activa: string
  // Fila (1-indexada) de la hoja activa usada como encabezado -null cuando
  // se usó el default (fila 1)-. Se devuelve para que el frontend pueda
  // recordar/mostrar el valor confirmado por el usuario tras el reanálisis.
  header_fila: number | null
  total_filas: number
  columnas: ColumnaOrigen[]
  mapeos: MapeoColumnaPrevio[]
  eda: EdaResultado
  // Todas las hojas no-"diccionario" del archivo, analizadas en un solo
  // llamado -permite mapear varias en el mismo flujo sin volver a analizar
  // el archivo por cada una-. Incluye también la hoja activa (redundante con
  // los campos de arriba, para no forzar al frontend a tratarla distinto).
  hojas: Record<string, HojaAnalizada>
}

export interface ImportarTorreResponse {
  carga_id: number
  variables_importadas: number
  dias_importados: number
  fecha_min: string
  fecha_max: string
}

export interface ChoiceCampo {
  valor: string | number
  etiqueta: string
}

export interface CampoDestino {
  nombre: string
  verbose_name: string
  help_text: string
  tipo: string
  tipo_raw: string
  requerido: boolean
  automatico: boolean
  max_length: number | null
  choices: ChoiceCampo[]
  es_fk: boolean
  modelo_fk: string | null
}

export interface GrupoModeloInfo {
  nombre: string
  icono: string
  orden: number
  orden_modelo: number
}

export interface TipoCobertura {
  id: number
  codigo: string
  nombre: string
}

export interface CamposDestinoResponse {
  modelos: Record<string, CampoDestino[]>
  grupos: Record<string, GrupoModeloInfo>
  tipos_cobertura: TipoCobertura[]
}

export interface FkChoicesResponse {
  choices: ChoiceCampo[]
}

// Selección hecha por el usuario para una columna del archivo (estado local
// del wizard, no un tipo de respuesta del backend).
export interface MapeoSeleccion {
  modelo: string
  campo: string
  tipoCobertura?: number | null
  gasFijo?: string | null
  sugerido?: boolean
  estrategiaNulos?: string
  valorRellenoManual?: string
  aplicarRegex?: boolean
  regexPatron?: string
}

export interface AtributoManual {
  modelo: string
  campo: string
  valor: string
}

// Un atributo de esta sección mapeado desde una columna que vive en OTRA
// hoja del mismo archivo (no la hoja activa) — el valor se resuelve
// cruzando filas por una clave común (ver _CLAVES_JOIN_HOJAS en el backend).
export interface AtributoCruzado {
  modelo: string
  campo: string
  hojaOrigen: string
  columnaOrigen: string
}

// Un segundo (o tercer) destino para la misma columna origen del destino
// principal (p. ej. "ID" completo → UnidadMuestreo.nombre, y una parte
// extraída por regex → UnidadExperimental.nombre).
export interface ExtraDestino {
  colIdx: number
  modelo: string
  campo: string
  aplicarRegex: boolean
  regexPatron: string
  tipoCobertura: number | null
}

export interface RegexSugeridoResponse {
  regex_patron: string | null
  columna_origen?: string
  fuente_nombre?: string
}

export interface VerificarExistenciaResponse {
  existentes: string[]
  soportado: boolean
}

export interface MapeoColumnaPayload {
  columna_origen: string
  hoja_origen?: string
  modelo_destino: string
  campo_destino: string
  transformacion: string
  regex_patron?: string
  factor_escala?: number | null
  mapeo_valores?: Record<string, string>
  valor_constante?: string
  estrategia_nulos?: string
  valor_relleno_manual?: string
  tipo_cobertura?: number | null
  gas_fijo?: string | null
}

export interface PostMapeoResponse {
  ok: boolean
  guardados: number
}

// Sugerencia de mapeo 1:1 por hoja, cuando el archivo subido ya trae los
// encabezados exactos de la plantilla descargable (ver "Ya tiene el formato
// de la plantilla" en FuenteDrawer) — evita pasar por el asistente manual.
export interface MapeoAutomaticoHoja {
  ok: boolean
  mapeos?: MapeoColumnaPayload[]
  columnas_sin_match?: string[]
  columnas_ambiguas?: string[]
}

export interface MapeoAutomaticoResponse {
  hojas: Record<string, MapeoAutomaticoHoja>
}

export interface ErrorFila {
  fila: number | null
  valor?: string | number | null
  tipo: string
  mensaje: string
}

export interface ColumnaConErrores {
  columna: string
  modelo_destino?: string
  campo_destino?: string
  total?: number
  ok?: number
  errores: ErrorFila[]
}

export interface ValidacionSeccionError {
  ok: false
  resumen: {
    total_filas: number
    columnas_mapeadas: number
    total_errores: number
    filas_limpias: number
    filas_con_errores: number
  }
  columnas: ColumnaConErrores[]
}

export interface RegistroPreview {
  accion: 'creado' | 'reutilizado'
  campos: Record<string, string | number | null>
}

export interface DetalleModeloPreview {
  registros: RegistroPreview[]
  total: number
  creados: number
  reutilizados: number
  truncado: boolean
}

export interface ResumenModeloImportado {
  creados: number
  reutilizados: number
}

export interface PrevisualizarSeccionResponse {
  ok: true
  hasta_grupo: number
  completo: boolean
  modelos: Record<string, ResumenModeloImportado>
  detalle: Record<string, DetalleModeloPreview>
}

export interface ImportarSeccionResponse {
  ok: true
  hasta_grupo: number
  completo: boolean
  modelos: Record<string, ResumenModeloImportado>
}

export type ProgresoImportacionEstado = 'idle' | 'en_progreso' | 'completado' | 'error'

export interface EstadoImportacionResponse {
  estado: ProgresoImportacionEstado
  actual: number
  total: number
  mensaje: string
  resultado?: ImportarSeccionResponse | ValidacionSeccionError | { error: string }
}

// ── capa bronce/staging (vista tipo Excel, Flujos CO2) — ver
// tasks/inprogress/rediseno-carga-flujos-co2-staging-bronce.md en el repo
// `context` ──────────────────────────────────────────────────────────────

export type EstadoFilaBronce = 'pendiente' | 'valido' | 'invalido' | 'promovido'

export interface CeldaBronceValor {
  valor: string | null
  error: string | null
  // No bloqueante -ver MapeoColumna.estrategia_invalido='aceptar'-: la fila
  // se promueve igual con este valor crudo, pero queda visible para corregir.
  advertencia?: string | null
}

export interface FilaBronceDatos {
  fila_idx: number
  estado: EstadoFilaBronce
  celdas: Record<string, CeldaBronceValor>
}

export interface ColumnaMapeadaBronce {
  modelo_destino: string
  campo_destino: string
  estrategia_invalido: string | null
}

export interface ListarBronceResponse {
  hoja: string
  total: number
  offset: number
  limit: number
  filas: FilaBronceDatos[]
  errores_por_columna: Record<string, number>
  advertencias_por_columna: Record<string, number>
  columnas_mapeadas: Record<string, ColumnaMapeadaBronce>
}

export interface ValorConteo {
  valor: string
  total: number
}

export interface ValoresColumnaBronceResponse {
  valores: ValorConteo[]
}

export interface PuntoGeograficoBronce {
  fila: number
  lat: number
  lon: number
  etiqueta: string
}

export interface PuntosGeograficosBronceResponse {
  puntos: PuntoGeograficoBronce[]
  advertencia?: string
}

export interface EditarCeldaBronceResponse {
  ok: true
  fila: FilaBronceDatos
  resumen: {
    ok: boolean
    hojas_bloqueadas?: string[]
    filas_promovidas?: number
    modelos?: Record<string, number[]>
  }
}

export interface ValorInvalidoConteo {
  valor: string | null
  total: number
  mensaje: string | null
  sugerencia: string | null
  // true = bloquea la fila (error); false = ya aceptado, no bloqueante
  // (advertencia, ver MapeoColumna.estrategia_invalido='aceptar').
  bloqueante: boolean
}

export interface ValoresInvalidosColumnaBronceResponse {
  valores: ValorInvalidoConteo[]
}

export interface CambiarEstrategiaInvalidoColumnaBronceResponse {
  ok: true
  resumen: {
    ok: boolean
    hojas_bloqueadas?: string[]
    filas_promovidas?: number
    modelos?: Record<string, number[]>
  }
}

export interface CorregirColumnaBronceMasivoResponse {
  ok: true
  total_corregidas: number
  resumen: {
    ok: boolean
    hojas_bloqueadas?: string[]
    filas_promovidas?: number
    modelos?: Record<string, number[]>
  }
}

export interface RemapearColumnaRegexBronceResponse {
  ok: true
}

// ── mapeo de columnas (/api/fuentes-datos/{id}/carga/{id}/mapeo/) ───

export interface MapeoColumna {
  columna_origen: string
  modelo_destino: string | null
  campo_destino: string | null
  transformacion: string
  regex_patron: string | null
  factor_escala: number | null
  mapeo_valores: Record<string, string> | null
  valor_constante: string | null
  estrategia_nulos: string | null
  valor_relleno_manual: string | null
  tipo_cobertura: number | null
  tipo_cobertura_nombre: string | null
  gas_fijo: string | null
}

export interface MapeoCarga {
  carga_id: number
  fuente_id: number
  fuente_nombre: string
  estado: string
  columnas_raw: (string | { nombre?: string; columna?: string })[]
  total_filas: number
  mapeos: MapeoColumna[]
}

// ── fuentes de datos (/api/fuentes-datos/, /api/fuentes-datos-crud/) ─

export interface ProyectoResumen {
  id: number
  nombre: string
}

export type MetodologiaFuente = 'flujos' | 'cos' | 'biomasa' | 'mom' | ''

export interface FuenteDatos {
  id: number
  nombre: string
  descripcion: string
  metodologia: MetodologiaFuente
  metodologia_label: string
  tipo: string
  tipo_label: string
  url: string
  estado: string
  estado_label: string
  responsable: string
  responsable_id: number | null
  proyecto: ProyectoResumen | null
  institucion: Institucion | null
  revisor_nombre: string
  revisor_id: number | null
  sitio: null
  fecha_datos: string | null
  notas: string
  created_at: string
  ultima_carga_importada_id: number | null
  carga_bronce_pendiente_id: number | null
  carga_bronce_completa_id: number | null
}

export interface FuentesDropdownResponse {
  fuentes: FuenteDatos[]
  proyectos: ProyectoResumen[]
}

// ── Reporte General y Administración de una fuente de datos ──

export interface ReporteFuenteDatos {
  total_cargas: number
  total_filas: number
  filas_por_hoja: { hoja: string; total: number }[]
  filas_por_estado: { estado: string; total: number }[]
  fecha_primera_carga: string | null
  fecha_ultima_carga: string | null
}

export interface HistorialFuenteDatosEntry {
  id: number
  accion: string
  detalle: string
  usuario_nombre: string
  created_at: string
}

// ── Formulario web: carga con mapeo asistido por IA (/api/ia-carga/*) ──

export interface IaCargaSubirResponse {
  fuente_id: number
  carga_id: number
  columnas: ColumnaOrigen[]
  total_filas: number
}

export interface FuenteDatosPayload {
  nombre: string
  descripcion?: string
  metodologia?: MetodologiaFuente
  url?: string
  tipo: string
  estado?: string
  responsable_id_write?: number | null
  proyecto_id?: number | null
  institucion_id?: number | null
}

// ── responsables/reportadores (/api/responsables/, /api/usuarios/) ──

// Cascada de nivel de acceso: cada uno incluye todo lo del anterior.
// ciudadano < investigador < reportador < admin < super_admin.
// admin gestiona datos/usuarios de su propia institución; super_admin no
// tiene límite de institución (ver PermisoFuenteDatos/SolicitudAccesoFuenteDatos
// para el acceso cruzado entre instituciones).
export type NivelAcceso = 'ciudadano' | 'investigador' | 'reportador' | 'admin' | 'super_admin'

export interface Responsable {
  id: number
  nombre: string
  cargo: string
  correo: string
  correo_institucional: string
  institucion: number | null
  institucion_nombre: string
  nivel: NivelAcceso
}

export interface UsuarioPayload {
  nombre: string
  cargo?: string
  correo?: string
  institucion?: number | null
  nivel?: NivelAcceso
  password?: string
}

// ── solicitudes de nivel (/api/solicitudes-nivel/) ────────────────────

export type EstadoSolicitudNivel = 'pendiente' | 'aprobada' | 'rechazada'

export interface SolicitudNivel {
  id: number
  usuario: number
  usuario_nombre: string
  nivel_actual: NivelAcceso
  nivel_solicitado: NivelAcceso
  motivo: string
  estado: EstadoSolicitudNivel
  resuelta_por: number | null
  created_at: string
}

export interface SolicitudNivelPayload {
  nivel_solicitado: NivelAcceso
  motivo?: string
}

// ── solicitudes de acceso a fuente de datos (/api/solicitudes-acceso-fuente/) ──

export type EstadoSolicitudAccesoFuenteDatos = 'pendiente' | 'aprobada' | 'rechazada'

export interface SolicitudAccesoFuenteDatos {
  id: number
  solicitante: number
  solicitante_nombre: string
  fuente_datos: number
  fuente_datos_nombre: string
  institucion_nombre: string | null
  motivo: string
  estado: EstadoSolicitudAccesoFuenteDatos
  resuelta_por: number | null
  created_at: string
}

export interface SolicitudAccesoFuenteDatosPayload {
  fuente_datos: number
  motivo?: string
}

// ── panel de seguimiento (/api/panel-seguimiento/) ────────────────────

export interface PanelSeguimientoFuente {
  id: number
  nombre: string
  estado: string
  estado_label: string
  institucion_nombre: string | null
}

export interface PanelSeguimientoUsuario {
  usuario_id: number
  usuario_nombre: string
  institucion_nombre: string | null
  fuentes: PanelSeguimientoFuente[]
}

export interface PanelSeguimiento {
  usuarios: PanelSeguimientoUsuario[]
}

// ── proyectos (/api/proyectos/) ──────────────────────────────────────

export interface Proyecto {
  id: number
  nombre: string
  coordinador: string
  correo_coordinador: string
  escala_espacial: string
  objetivo_general: string
  fecha_inicio: string | null
  fecha_fin: string | null
  instituciones: number[]
  instituciones_detalle: Institucion[]
}

export interface ProyectoPayload {
  nombre: string
  coordinador?: string
  correo_coordinador?: string
  objetivo_general?: string
  fecha_inicio?: string | null
  fecha_fin?: string | null
  instituciones?: number[]
}

// ── instituciones (/api/instituciones/) ──────────────────────────────

export interface Institucion {
  id: number
  nombre: string
  correo: string
}

export interface InstitucionPayload {
  nombre: string
  correo?: string
}

// ── roles de usuario (/api/roles-usuario/) ───────────────────────────

export interface RolUsuario {
  id: number
  codigo: string
  nombre: string
}

// ── catálogo del modelo de datos (assets/data/catalogo.json, generado
// en el backend con `generate_catalogo` y empaquetado como archivo
// estático del proyecto — no hay endpoint API para esto) ────────────

export interface EntidadCatalogo {
  nombre: string
  verbose_name: string
  verbose_name_plural: string
  descripcion: string
  total_campos: number
  campos: CampoDestino[]
  datos_semilla?: Record<string, string | number | null>[]
}

export interface GrupoCatalogo {
  nombre: string
  icono: string
  color: string
  entidades: EntidadCatalogo[]
}

export interface CatalogoData {
  grupos: GrupoCatalogo[]
}

// ── asistente RAG (/chat, /ingest) ──────────────────────────────

export interface ChatSource {
  source: string
  content: string
  score: number
}

// Excel que el asistente preparó con los datos consultados (GET /descargas/excel)
export interface DescargaExcel {
  archivo: string
  nombre: string
  filas: number
  hojas?: string[]
}

export interface ChatResponse {
  answer: string
  sources: ChatSource[]
  descargas?: DescargaExcel[]
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: ChatSource[]
  error?: boolean
  // Archivo recién subido (clave en el bucket): muestra el botón «Descargar».
  archivo?: string
  // Excel con los datos consultados: muestra el botón «Descargar Excel».
  descargas?: DescargaExcel[]
}

// ── subida de documentos desde el chat (POST {VITE_API_URL}/documentos) ──

export interface CargaDocumentoResponse {
  aceptado: boolean
  mensaje: string
  tipo: string | null
  fragmentos: number
  archivo: string | null
  pendiente: boolean
  faltantes: string[]
  // El archivo no era el descrito: se puede elegir otro sin repetir los pasos.
  reintentar?: boolean
  // Lugar interpretado por el asistente (paso de revisar el lugar).
  lugar?: string | null
}
