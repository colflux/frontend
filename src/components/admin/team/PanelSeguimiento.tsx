import { usePanelSeguimiento } from '@/hooks/usePanelSeguimiento'

const badgeEstadoClass: Record<string, string> = {
  pendiente: 'bg-surface text-fg-muted',
  en_proceso: 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-400',
  completo: 'bg-green-100 dark:bg-green-950/40 text-green-800 dark:text-green-400',
  con_errores: 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400',
}

export function PanelSeguimiento() {
  const { data, isLoading } = usePanelSeguimiento()

  if (isLoading) return <p className="text-sm text-fg-muted">Cargando panel…</p>
  if (!data || data.usuarios.length === 0) {
    return <p className="text-sm text-fg-muted">No hay fuentes de datos en tu jurisdicción todavía.</p>
  }

  return (
    <div className="flex flex-col gap-4">
      {data.usuarios.map((u) => (
        <div key={u.usuario_id} className="bg-surface border border-border rounded-md px-4 py-3">
          <p className="text-sm font-semibold text-fg">
            {u.usuario_nombre}
            {u.institucion_nombre && <span className="text-fg-muted font-normal"> — {u.institucion_nombre}</span>}
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {u.fuentes.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-fg-muted">
                  {f.nombre}
                  {f.institucion_nombre && <span className="text-fg-subtle"> ({f.institucion_nombre})</span>}
                </span>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${badgeEstadoClass[f.estado] ?? 'bg-surface text-fg-muted'}`}
                >
                  {f.estado_label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
