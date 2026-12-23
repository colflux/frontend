import { useQuery } from '@tanstack/react-query'
import { panelSeguimientoService } from '@/services/panelSeguimiento.service'
import { useAuthStore } from '@/store/useAuthStore'

export function usePanelSeguimiento() {
  const token = useAuthStore((s) => s.token)
  return useQuery({
    queryKey: ['panel-seguimiento', token],
    queryFn: () => panelSeguimientoService.obtener(token as string),
    enabled: !!token,
  })
}
