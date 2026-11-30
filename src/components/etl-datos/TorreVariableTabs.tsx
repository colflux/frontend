import { VARIABLES_TORRE } from './variablesTorre'

const LABEL_POR_VALOR = new Map(VARIABLES_TORRE.map((v) => [v.value, v.label]))

interface Props {
  value: string
  onChange: (value: string) => void
  // Valores de `tipo_variable` que de verdad existen en la carga actual
  // (ver `facetas` en DatosProyectoResponse) — si todavía no llegaron,
  // no se muestra ninguna pestaña de variable.
  disponibles: string[]
}

export function TorreVariableTabs({ value, onChange, disponibles }: Props) {
  if (!disponibles.length) return null

  return (
    <div data-tour="etl-tabs-variable" className="flex gap-1.5 flex-wrap -mt-1">
      <button
        type="button"
        onClick={() => onChange('')}
        className={`px-3 py-1 text-xs font-semibold rounded-full border transition-colors ${
          value === ''
            ? 'text-brand-teal-dark dark:text-brand-teal-bright bg-brand-teal-light dark:bg-brand-teal/10 border-brand-teal'
            : 'text-fg-muted bg-panel border-border hover:text-fg'
        }`}
      >
        Todas
      </button>
      {disponibles.map((valor) => (
        <button
          key={valor}
          type="button"
          onClick={() => onChange(valor)}
          className={`px-3 py-1 text-xs font-semibold rounded-full border transition-colors ${
            value === valor
              ? 'text-brand-teal-dark dark:text-brand-teal-bright bg-brand-teal-light dark:bg-brand-teal/10 border-brand-teal'
              : 'text-fg-muted bg-panel border-border hover:text-fg'
          }`}
        >
          {LABEL_POR_VALOR.get(valor) ?? valor}
        </button>
      ))}
    </div>
  )
}
