import { create } from 'zustand'
import type { CategoriaDato } from '@/types'

// Una capa = una combinación categoría + sub-filtro (gas para flujos,
// variable para torre; biomasa/cos no tienen sub-filtro) que se puede
// mostrar/ocultar de forma independiente en el mapa de Capas -a diferencia
// del mapa principal, que solo muestra una categoría/variable a la vez-.
export interface CapaConfig {
  id: string
  categoria: CategoriaDato
  subFiltro?: string
  label: string
  color: string
  opacity: number
  visible: boolean
}

interface CapasStore {
  capas: CapaConfig[]
  addCapa: (capa: Omit<CapaConfig, 'id' | 'visible' | 'opacity'>) => void
  removeCapa: (id: string) => void
  toggleCapa: (id: string) => void
  updateCapa: (id: string, patch: Partial<Pick<CapaConfig, 'color' | 'opacity'>>) => void
}

export const useCapasStore = create<CapasStore>((set) => ({
  // Semilla inicial: flujo de CO2, para que el mapa no arranque vacío.
  capas: [
    {
      id: 'seed-co2',
      categoria: 'flujos',
      subFiltro: 'CO2',
      label: 'Flujo de CO₂',
      color: '#198A77',
      opacity: 1,
      visible: true,
    },
  ],
  addCapa: (capa) =>
    set((s) => ({
      capas: [
        ...s.capas,
        { ...capa, id: `capa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, visible: true, opacity: 1 },
      ],
    })),
  removeCapa: (id) => set((s) => ({ capas: s.capas.filter((c) => c.id !== id) })),
  toggleCapa: (id) =>
    set((s) => ({ capas: s.capas.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c)) })),
  updateCapa: (id, patch) =>
    set((s) => ({ capas: s.capas.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
}))
