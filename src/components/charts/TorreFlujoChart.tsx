import { useMemo } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useSeriesTorre } from '@/hooks/useSeriesTorre'
import { useThemeStore } from '@/store/useThemeStore'
import { TORRE_VARIABLE_LABELS, CATEGORIA_COLORS, formatUnidad } from '@/utils/formatters'
import { CargandoGrafica, TarjetaGrafica } from '@/components/charts/TarjetaGrafica'

interface Props {
  sitioId: number
  variable: string
}

const TRES_MESES_MS = 1000 * 60 * 60 * 24 * 90
const fmtFecha = (d: Date) => d.toISOString().slice(0, 10)

export function TorreFlujoChart({ sitioId, variable }: Props) {
  const { desde, hasta } = useMemo(() => {
    const hoy = new Date()
    return { desde: fmtFecha(new Date(hoy.getTime() - TRES_MESES_MS)), hasta: fmtFecha(hoy) }
  }, [])

  const { data, isLoading } = useSeriesTorre({ variable, sitio: sitioId, desde, hasta })
  const isDark = useThemeStore((s) => s.theme === 'dark')
  const tickColor = isDark ? '#94a3b8' : '#64748b'
  const label = TORRE_VARIABLE_LABELS[variable] ?? variable
  const titulo = `${label} — últimos 3 meses`

  const puntos = useMemo(
    () =>
      (data?.resultados ?? [])
        .map((r) => ({ fecha: r.fecha, valor: r.valor }))
        .sort((a, b) => a.fecha.localeCompare(b.fecha)),
    [data]
  )
  const unidad = data?.resultados[0]?.unidad ?? null

  if (isLoading) {
    return (
      <TarjetaGrafica titulo={titulo}>
        <CargandoGrafica />
      </TarjetaGrafica>
    )
  }

  if (!puntos.length) return null

  return (
    <TarjetaGrafica titulo={titulo}>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={puntos} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
          <XAxis dataKey="fecha" tick={{ fill: tickColor, fontSize: 11 }} />
          <YAxis tick={{ fill: tickColor, fontSize: 11 }} />
          <Tooltip
            contentStyle={{
              background: isDark ? '#1e293b' : '#ffffff',
              border: `1px solid ${isDark ? '#334155' : '#e2e8e4'}`,
              borderRadius: 6,
            }}
            labelStyle={{ color: isDark ? '#e2e8f0' : '#0f172a' }}
            formatter={(v: number) => [`${v}${unidad ? ` ${formatUnidad(unidad)}` : ''}`, label]}
          />
          <Line type="monotone" dataKey="valor" stroke={CATEGORIA_COLORS.torre} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </TarjetaGrafica>
  )
}
