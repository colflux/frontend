import { useState } from 'react'
import { CapasMap } from '@/components/map/CapasMap'
import { CapasPanel } from '@/features/capas/CapasPanel'
import { Card } from '@/components/common/Card'
import { SiteDetailPanel } from '@/components/detalle/SiteDetailPanel'
import type { SitioFeature } from '@/types'

export function Capas() {
  const [selectedSitio, setSelectedSitio] = useState<SitioFeature | null>(null)

  return (
    <div className="flex h-[calc(100vh-56px)]">
      <aside className="w-[380px] min-w-[380px] bg-panel border-r border-border overflow-y-auto flex flex-col gap-4 p-4">
        <Card title="Capas">
          <CapasPanel />
        </Card>
      </aside>

      <div className="relative flex-1">
        <CapasMap onSelectSitio={setSelectedSitio} />

        {selectedSitio && (
          <div className="absolute bottom-0 left-0 right-0 flex flex-col">
            <div className="bg-panel/90 backdrop-blur-sm border-t border-border">
              <SiteDetailPanel sitio={selectedSitio} onClose={() => setSelectedSitio(null)} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
