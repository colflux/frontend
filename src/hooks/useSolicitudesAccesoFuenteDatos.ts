import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { solicitudesAccesoFuenteDatosService } from '@/services/solicitudesAccesoFuenteDatos.service'
import { useAuthStore } from '@/store/useAuthStore'
import type { SolicitudAccesoFuenteDatosPayload } from '@/types'

export function useSolicitudesAccesoFuenteDatos() {
  const token = useAuthStore((s) => s.token)
  return useQuery({
    queryKey: ['solicitudes-acceso-fuente', token],
    queryFn: () => solicitudesAccesoFuenteDatosService.listar(token as string),
    enabled: !!token,
  })
}

export function useCrearSolicitudAccesoFuenteDatos() {
  const token = useAuthStore((s) => s.token)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SolicitudAccesoFuenteDatosPayload) =>
      solicitudesAccesoFuenteDatosService.crear(token as string, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['solicitudes-acceso-fuente'] }),
  })
}

export function useResolverSolicitudAccesoFuenteDatos() {
  const token = useAuthStore((s) => s.token)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, estado }: { id: number; estado: 'aprobada' | 'rechazada' }) =>
      solicitudesAccesoFuenteDatosService.resolver(token as string, id, estado),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['solicitudes-acceso-fuente'] })
      queryClient.invalidateQueries({ queryKey: ['fuentes-dropdown'] })
    },
  })
}
