import { COLOR_LOW, COLOR_MID, COLOR_HIGH } from '@/utils/choropleth'
import { formatUnidad } from '@/utils/formatters'

interface Props {
  variableLabel: string
  min: number
  max: number
  unidad?: string
}

export function FootprintLegend({ variableLabel, min, max, unidad }: Props) {
  return (
    <div className="absolute top-28 left-3 z-10 flex flex-col gap-2 rounded-md border border-slate-300 bg-white/95 px-3 py-2 shadow-sm dark:border-slate-600 dark:bg-slate-800/95">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Footprint — {variableLabel}
      </p>
      <div
        className="h-2.5 w-40 rounded-full"
        style={{ background: `linear-gradient(to right, ${COLOR_LOW}, ${COLOR_MID}, ${COLOR_HIGH})` }}
      />
      <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300">
        <span>
          {min.toLocaleString('es-CO', { maximumFractionDigits: 3 })} {unidad ? formatUnidad(unidad) : ''}
        </span>
        <span>
          {max.toLocaleString('es-CO', { maximumFractionDigits: 3 })} {unidad ? formatUnidad(unidad) : ''}
        </span>
      </div>
    </div>
  )
}
