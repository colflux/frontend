import { useQuery } from '@tanstack/react-query'
import { geoService } from '@/services/geo.service'
import type { SerieTorreFilters } from '@/types'

export function useSeriesTorre(filters: SerieTorreFilters) {
  return useQuery({
    queryKey: ['series-torre', filters],
    queryFn: () => geoService.getSeriesTorre(filters),
    enabled: !!filters.variable,
  })
}
