import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/common/Card'
import { BarrasHorizontalesChart } from '@/components/charts/BarrasHorizontalesChart'
import { DonaChart } from '@/components/charts/DonaChart'
import { fuentesService } from '@/services/fuentes.service'
import { useAuthStore } from '@/store/useAuthStore'

const ESTADO_LABEL: Record<string, string> = {
  pendiente: 'Pendiente de validar',
  valido: 'Válido',
  invalido: 'Con errores',
  promovido: 'Promovido',
}

function formatFecha(fecha: string | null) {
  if (!fecha) return '—'
  return new Date(fecha).toLocaleDateString('es-CO', { year: 'numeric', month: 'short', day: 'numeric' })
}

interface Props {
  fuenteId: number
}

export function ReporteGeneralFuente({ fuenteId }: Props) {
  const token = useAuthStore((s) => s.token)
  const { data: reporte, isLoading } = useQuery({
    queryKey: ['fuente-reporte', fuenteId],
    queryFn: () => fuentesService.getReporte(token ?? '', fuenteId),
  })

  if (isLoading) return <p className="text-sm text-fg-muted mt-4">Cargando reporte…</p>
  if (!reporte) return null

  const porHoja = reporte.filas_por_hoja.map((f) => ({ nombre: f.hoja, valor: f.total }))
  const porEstado = reporte.filas_por_estado.map((f) => ({
    nombre: ESTADO_LABEL[f.estado] ?? f.estado,
    valor: f.total,
  }))

  return (
    <div className="flex flex-col gap-4 mt-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <p className="text-2xl font-bold text-fg">{reporte.total_filas.toLocaleString('es-CO')}</p>
          <p className="text-xs text-fg-muted mt-1">Filas subidas</p>
        </Card>
        <Card>
          <p className="text-2xl font-bold text-fg">{reporte.total_cargas}</p>
          <p className="text-xs text-fg-muted mt-1">Cargas realizadas</p>
        </Card>
        <Card>
          <p className="text-sm font-bold text-fg">{formatFecha(reporte.fecha_primera_carga)}</p>
          <p className="text-xs text-fg-muted mt-1">Primera carga</p>
        </Card>
        <Card>
          <p className="text-sm font-bold text-fg">{formatFecha(reporte.fecha_ultima_carga)}</p>
          <p className="text-xs text-fg-muted mt-1">Última carga</p>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <BarrasHorizontalesChart
          titulo="Filas por hoja"
          datos={porHoja}
          total={reporte.total_filas}
          unidad={['fila', 'filas']}
        />
        <DonaChart titulo="Estado de las filas" datos={porEstado} subtitulo="Filas" porcentajes />
      </div>
    </div>
  )
}
