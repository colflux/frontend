import type { PanelSeguimiento } from '@/types'

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8001/api'

export const panelSeguimientoService = {
  obtener: async (token: string): Promise<PanelSeguimiento> => {
    const res = await fetch(`${API_BASE}/panel-seguimiento/`, {
      headers: { Authorization: `Token ${token}` },
    })
    if (!res.ok) throw new Error(`Error ${res.status}`)
    return res.json() as Promise<PanelSeguimiento>
  },
}
