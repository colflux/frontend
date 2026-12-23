import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/common/Card'
import { fuentesService } from '@/services/fuentes.service'
import { useUsuarios } from '@/hooks/useUsuarios'
import { useRolActual } from '@/hooks/useRolActual'
import { useAuthStore } from '@/store/useAuthStore'
import { useFuenteDrawerStore } from '@/store/useFuenteDrawerStore'
import type { FuenteDatos } from '@/types'

function formatFechaHora(fecha: string) {
  return new Date(fecha).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
}

interface Props {
  fuenteId: number
  fuenteActual: FuenteDatos | null
}

export function AdministracionFuente({ fuenteId, fuenteActual }: Props) {
  const token = useAuthStore((s) => s.token)
  const { isAdmin } = useRolActual()
  const openFuenteDrawer = useFuenteDrawerStore((s) => s.openDrawer)
  const queryClient = useQueryClient()
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { data: usuarios } = useUsuarios()
  const { data: historial, isLoading: cargandoHistorial } = useQuery({
    queryKey: ['fuente-historial', fuenteId],
    queryFn: () => fuentesService.getHistorial(token ?? '', fuenteId),
  })

  // Colaboradores: primera instancia = toda persona de la misma institución
  // que el reportador (no requiere un PermisoFuenteDatos explícito). Es la
  // institución del *reportador*, no la de la fuente -pueden diferir si al
  // crear la fuente se eligió una entidad distinta a la del reportador-.
  const reportador = (usuarios ?? []).find((u) => u.id === fuenteActual?.responsable_id)
  const institucionColaboradores = reportador?.institucion ?? null
  const colaboradores = (usuarios ?? []).filter(
    (u) => institucionColaboradores != null && u.institucion === institucionColaboradores
  )

  const asignarRevisor = useMutation({
    mutationFn: (revisorId: number | null) => fuentesService.asignarRevisor(token ?? '', fuenteId, revisorId),
    onMutate: () => {
      setGuardando(true)
      setError(null)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fuente-historial', fuenteId] })
      queryClient.invalidateQueries({ queryKey: ['fuentes-dropdown'] })
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'No se pudo asignar el revisor.'),
    onSettled: () => setGuardando(false),
  })

  return (
    <div className="flex flex-col gap-4 mt-4">
      <Card
        title="Fuente de datos"
        action={
          fuenteActual?.estado === 'completo' ? (
            <span
              title="Ya no se puede editar: la fuente y el archivo quedan bloqueados una vez cargados los datos"
              className="text-xs font-medium text-fg-subtle opacity-60 cursor-not-allowed"
            >
              ✎ Editar
            </span>
          ) : (
            <button
              type="button"
              onClick={() => fuenteActual && openFuenteDrawer({ fuente: fuenteActual })}
              title="Editar fuente"
              className="text-xs font-medium text-fg-muted hover:text-fg"
            >
              ✎ Editar
            </button>
          )
        }
      >
        <div className="flex flex-wrap gap-6">
          <div>
            <p className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-1">Entidad</p>
            <p className="text-sm font-semibold text-fg">{fuenteActual?.institucion?.nombre || 'Sin entidad asignada'}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-1">Proyecto</p>
            <p className="text-sm font-semibold text-fg">{fuenteActual?.proyecto?.nombre || 'Sin proyecto asignado'}</p>
          </div>
        </div>
      </Card>

      <Card title="Personas a cargo de estos datos">
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-1">Reportador</p>
            <p className="text-xs text-fg-muted mb-1.5">Quien subió estos datos.</p>
            <p className="text-sm font-semibold text-fg">{fuenteActual?.responsable || 'Sin reportador asignado'}</p>
          </div>

          <div>
            <p className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-1">Validador</p>
            <p className="text-xs text-fg-muted mb-1.5">Quien revisa y valida los datos subidos.</p>
            {isAdmin ? (
              <select
                className="w-full max-w-xs bg-surface border border-border rounded-md px-3 py-2 text-sm text-fg"
                value={fuenteActual?.revisor_id ?? ''}
                disabled={guardando}
                onChange={(e) => asignarRevisor.mutate(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Sin validador asignado</option>
                {(usuarios ?? []).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm font-semibold text-fg">{fuenteActual?.revisor_nombre || 'Sin validador asignado'}</p>
            )}
            {error && <p className="text-xs text-red-600 dark:text-red-400 mt-2">{error}</p>}
          </div>

          <div>
            <p className="text-xs font-semibold text-fg-muted uppercase tracking-wider mb-1">
              Colaboradores ({colaboradores.length})
            </p>
            <p className="text-xs text-fg-muted mb-1.5">
              Personas de la misma institución que el reportador, con acceso a estos datos.
            </p>
            {!colaboradores.length ? (
              <p className="text-sm text-fg-muted">Sin colaboradores registrados.</p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {colaboradores.map((u) => (
                  <li
                    key={u.id}
                    className="text-xs font-medium px-2.5 py-1 rounded-full bg-surface border border-border text-fg"
                  >
                    {u.nombre}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>

      <Card title="Historial de cambios">
        {cargandoHistorial ? (
          <p className="text-sm text-fg-muted">Cargando historial…</p>
        ) : !historial?.length ? (
          <p className="text-sm text-fg-muted">Todavía no hay cambios registrados sobre esta fuente.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {historial.map((entrada) => (
              <li key={entrada.id} className="border-b border-border last:border-0 pb-2.5 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-fg">{entrada.accion}</p>
                  <p className="text-xs text-fg-muted whitespace-nowrap">{formatFechaHora(entrada.created_at)}</p>
                </div>
                {entrada.detalle && <p className="text-xs text-fg-muted mt-0.5">{entrada.detalle}</p>}
                {entrada.usuario_nombre && (
                  <p className="text-xs text-fg-muted mt-0.5">por {entrada.usuario_nombre}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
